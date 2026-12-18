import { afterEach, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Account } from '../../ledger/domain/account';
import type { Transaction } from '../../ledger/domain/transaction';
import type { Settings } from '../../settings/settings';
import { queryBalances } from '../../ledger/application/query-balances';
import { listTransactions } from '../../ledger/application/list-transactions';
import type { Clock } from '../../ledger/ports/clock';
import type { IdGenerator } from '../../ledger/ports/id-generator';
import { registerTransaction } from '../../ledger/application/register-transaction';
import { CATEGORIES, addCategory } from '../../categories/catalog';
import { createCard, registerInstallmentPurchase, registerPurchase } from '../../card/card';
import { openSqliteStorage } from './index';

const dirs: string[] = [];

function tempFile(name = 'ledger.sqlite'): string {
	const dir = mkdtempSync(join(tmpdir(), 'financeiro-sdk-store-'));
	dirs.push(dir);
	return join(dir, name);
}

afterEach(() => {
	for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const clock: Clock = {
	today: () => '2026-11-20',
	now: () => '2026-11-20T12:00:00.000Z'
};

function sequentialIds(): IdGenerator {
	let n = 0;
	return { newId: () => `txn_${++n}` };
}

const checking: Account = {
	id: 'acc_1',
	type: 'checking',
	name: 'Cash',
	description: 'conta do dia a dia',
	openingBalance: 100000,
	active: true,
	createdAt: '2026-11-01T00:00:00.000Z'
};

const savings: Account = {
	id: 'acc_2',
	type: 'savings',
	name: 'Reserva',
	description: '',
	openingBalance: 50000,
	active: true,
	linkedAccountId: 'acc_1',
	category: 'reserve',
	createdAt: '2026-11-02T00:00:00.000Z'
};

const settings: Settings = {
	currency: 'BRL',
	split: { general: 70, debts: 20, reserve: 10 },
	safetyMargin: 10000,
	installments: 'block'
};

test('conta, lançamento, configuração e chave sobrevivem a fechar e reabrir', async () => {
	const file = tempFile();

	const first = await openSqliteStorage({ file });
	await first.settings.save(settings);
	await first.ledger.saveAccount(savings);
	await first.ledger.saveAccount(checking);

	const ids = sequentialIds();
	const entry = await first.transaction(async (storage) => {
		const created = await registerTransaction(storage.ledger, clock, ids, {
			date: '2026-11-10',
			description: 'Mercado',
			type: 'expense',
			amount: 25000,
			category: 'groceries',
			accountId: 'acc_1'
		});
		const transfer = await registerTransaction(storage.ledger, clock, ids, {
			date: '2026-11-11',
			description: 'Aporte',
			type: 'transfer',
			amount: 10000,
			category: 'transfer',
			accountId: 'acc_1',
			destinationAccountId: 'acc_2'
		});
		return [created, transfer];
	});
	expect(entry).toHaveLength(2);

	await first.ledger.insertTransaction({
		id: 'txn_card',
		date: '2026-11-12',
		description: 'Farmácia',
		type: 'card-expense',
		amount: 3000,
		category: 'pharmacy',
		accountId: 'card_1',
		cardId: 'card_1',
		invoiceReference: '2026-11',
		installment: { current: 1, total: 3 },
		installmentGroupId: 'grp_1',
		createdAt: '2026-11-12T09:00:00.000Z'
	});

	await first.idempotency.save('key-1', { command: 'post', result: '{"id":"txn_1"}' });

	const balances = await queryBalances(first.ledger, clock);
	expect(balances.totalChecking).toBe(65000);
	expect(balances.totalSavings).toBe(60000);
	expect(balances.total).toBe(125000);
	first.close();

	const second = await openSqliteStorage({ file });

	expect(await second.settings.read()).toEqual(settings);
	expect((await second.ledger.listAccounts()).map((row) => row.id)).toEqual(['acc_1', 'acc_2']);
	expect(await second.ledger.listAccounts()).toContainEqual(savings);

	const transactions = await listTransactions(second.ledger);
	expect(transactions.map((row) => row.id)).toEqual(['txn_1', 'txn_2', 'txn_card']);
	expect(transactions[2]).toEqual<Transaction>({
		id: 'txn_card',
		date: '2026-11-12',
		description: 'Farmácia',
		type: 'card-expense',
		amount: 3000,
		category: 'pharmacy',
		accountId: 'card_1',
		cardId: 'card_1',
		invoiceReference: '2026-11',
		installment: { current: 1, total: 3 },
		installmentGroupId: 'grp_1',
		createdAt: '2026-11-12T09:00:00.000Z'
	});

	expect(await second.idempotency.find('key-1')).toEqual({
		command: 'post',
		result: '{"id":"txn_1"}'
	});
	expect(await second.idempotency.find('missing')).toBeNull();

	await second.ledger.deleteTransaction('txn_2');
	expect((await second.ledger.listTransactions()).map((row) => row.id)).toEqual(['txn_card', 'txn_1']);
	await second.ledger.saveAccount({ ...checking, name: 'Cash 2', active: false });
	expect((await second.ledger.listAccounts())[0]).toEqual({ ...checking, name: 'Cash 2', active: false });
	second.close();
});

test('a transação desfaz a escrita quando o trabalho falha', async () => {
	const storage = await openSqliteStorage({ file: ':memory:' });
	await storage.ledger.saveAccount(checking);

	await expect(
		storage.transaction(async (inner) => {
			await inner.ledger.saveAccount(savings);
			await inner.settings.save(settings);
			throw new Error('falha no meio');
		})
	).rejects.toThrow('falha no meio');

	expect(await storage.ledger.listAccounts()).toHaveLength(1);
	expect(await storage.settings.read()).toBeNull();
	storage.close();
});

test('a transação aninhada junta na externa', async () => {
	const storage = await openSqliteStorage({ file: ':memory:' });

	await expect(
		storage.transaction(async (outer) =>
			outer.transaction(async (inner) => {
				await inner.ledger.saveAccount(checking);
				throw new Error('falha interna');
			})
		)
	).rejects.toThrow('falha interna');

	expect(await storage.ledger.listAccounts()).toEqual([]);
	storage.close();
});

test('configuração ausente lê nulo em vez de inventar valor', async () => {
	const storage = await openSqliteStorage({ file: ':memory:' });
	expect(await storage.settings.read()).toBeNull();
	await storage.settings.save(settings);
	await storage.settings.save({ ...settings, safetyMargin: 20000 });
	expect(await storage.settings.read()).toEqual({ ...settings, safetyMargin: 20000 });
	storage.close();
});

test('lançamento e compra de cartão aceitam categoria personalizada pelo catálogo informado', async () => {
	const storage = await openSqliteStorage({ file: ':memory:' });
	const catalog = addCategory(CATEGORIES, { value: 'gifts', label: 'Presentes', flow: ['expense'] });
	await storage.categories.save(catalog);
	const loaded = await storage.categories.read();
	expect(loaded.find((row) => row.value === 'gifts')).toEqual({
		value: 'gifts',
		label: 'Presentes',
		flow: ['expense'],
		builtin: false
	});

	const ids = sequentialIds();
	const entry = await registerTransaction(
		storage.ledger,
		clock,
		ids,
		{
			date: '2026-11-10',
			description: 'Presente',
			type: 'expense',
			amount: 5000,
			category: 'gifts',
			accountId: 'acc_1'
		},
		loaded
	);
	expect(entry.category).toBe('gifts');
	await expect(
		registerTransaction(storage.ledger, clock, ids, {
			date: '2026-11-10',
			description: 'Presente',
			type: 'expense',
			amount: 5000,
			category: 'gifts',
			accountId: 'acc_1'
		})
	).rejects.toThrow('unknown_category');

	const card = createCard({
		id: 'card_1',
		createdAt: '2026-11-01T00:00:00.000Z',
		name: 'Nubank',
		limit: 500000,
		closingDay: 10,
		dueDay: 17,
		color: '#000'
	});
	const purchase = registerPurchase({
		id: 'txn_card',
		createdAt: '2026-11-12T00:00:00.000Z',
		card,
		date: '2026-11-12',
		description: 'Presente no cartão',
		amount: 3000,
		category: 'gifts',
		catalog: loaded
	});
	expect(purchase.category).toBe('gifts');
	const installment = registerInstallmentPurchase({
		groupId: 'grp_1',
		ids: ['i1', 'i2'],
		createdAt: '2026-11-12T00:00:00.000Z',
		card,
		date: '2026-11-12',
		description: 'Presente parcelado',
		totalAmount: 3000,
		totalInstallments: 2,
		category: 'gifts',
		catalog: loaded
	});
	expect(installment.map((row) => row.category)).toEqual(['gifts', 'gifts']);
	storage.close();
});

test('nenhum agregado da porta ficou de fora', async () => {
	const storage = await openSqliteStorage({ file: ':memory:' });
	await storage.cards.save({
		id: 'card_1',
		name: 'Nubank',
		limit: 100000,
		closingDay: 10,
		dueDay: 17,
		color: '#000',
		active: true,
		createdAt: '2026-01-01T00:00:00.000Z'
	});
	expect(await storage.cards.list()).toHaveLength(1);
	await storage.cards.remove('card_1');
	expect(await storage.cards.list()).toEqual([]);
	storage.close();
});
