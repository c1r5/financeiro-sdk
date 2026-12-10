import { expect, test } from 'bun:test';
import { consultarSaldos } from './application/query-balances';
import { listarTransacoes } from './application/list-transactions';
import { registrarTransacao } from './application/register-transaction';
import { removerTransacao } from './application/remove-transaction';
import type { Account } from './domain/account';
import type { Transaction } from './domain/transaction';
import type { IdGenerator } from './ports/id-generator';
import type { Clock } from './ports/clock';
import type { LedgerRepository } from './ports/ledger-repository';

class InMemoryLedger implements LedgerRepository {
	private accounts: Account[] = [];
	private transactions: Transaction[] = [];

	async listarContas(): Promise<Account[]> {
		return [...this.accounts];
	}

	async gravarConta(account: Account): Promise<void> {
		this.accounts.push(account);
	}

	async listarTransacoes(): Promise<Transaction[]> {
		return [...this.transactions];
	}

	async incluirTransacao(transaction: Transaction): Promise<void> {
		this.transactions.push(transaction);
	}

	async removerTransacao(id: string): Promise<void> {
		this.transactions = this.transactions.filter((t) => t.id !== id);
	}
}

test('o razão registra, lista, calcula saldo e remove', async () => {
	const ledger = new InMemoryLedger();
	let instant = 0;
	const clock: Clock = {
		today: () => '2026-11-18',
		agora: () => {
			instant += 1;
			return `2026-11-18T12:00:0${instant}.000Z`;
		}
	};
	let sequence = 0;
	const ids: IdGenerator = {
		novoId: () => {
			sequence += 1;
			return `id-${sequence}`;
		}
	};
	const checking: Account = {
		id: 'cc',
		type: 'checking',
		name: 'Nubank',
		description: '',
		openingBalance: 0,
		active: true,
		createdAt: '2026-01-01T00:00:00.000Z'
	};
	const savings: Account = {
		id: 'pp',
		type: 'savings',
		name: 'Reserva',
		description: '',
		openingBalance: 0,
		active: true,
		createdAt: '2026-01-01T00:00:00.000Z'
	};
	await ledger.gravarConta(checking);
	await ledger.gravarConta(savings);

	const salary = await registrarTransacao(ledger, clock, ids, {
		date: '2026-11-01',
		description: 'Salário',
		type: 'income',
		amount: -10000,
		category: 'salary',
		accountId: 'cc'
	});
	await registrarTransacao(ledger, clock, ids, {
		date: '2026-12-01',
		description: 'Aluguel futuro',
		type: 'expense',
		amount: 500,
		category: 'housing',
		accountId: 'cc'
	});
	await registrarTransacao(ledger, clock, ids, {
		date: '2026-11-02',
		description: 'Mercado no cartão',
		type: 'card-expense',
		amount: 2000,
		category: 'groceries',
		accountId: 'card',
		cardId: 'card',
		invoiceReference: '2026-12'
	});
	await registrarTransacao(ledger, clock, ids, {
		date: '2026-11-18',
		description: 'Aporte',
		type: 'income',
		amount: 3000,
		category: 'savings',
		accountId: 'pp'
	});

	expect(salary.amount).toBe(10000);
	expect(salary.id).toBe('id-1');

	const all = await listarTransacoes(ledger);
	expect(all.map((t) => t.description)).toEqual([
		'Salário',
		'Mercado no cartão',
		'Aporte',
		'Aluguel futuro'
	]);

	const november = await listarTransacoes(ledger, { month: 11, year: 2026 });
	expect(november.map((t) => t.description)).toEqual(['Salário', 'Mercado no cartão', 'Aporte']);

	const income = await listarTransacoes(ledger, { type: 'income' });
	expect(income.map((t) => t.description)).toEqual(['Salário', 'Aporte']);

	const search = await listarTransacoes(ledger, { text: 'salá' });
	expect(search.map((t) => t.id)).toEqual([salary.id]);

	const balances = await consultarSaldos(ledger, clock);
	expect(balances.totalChecking).toBe(10000);
	expect(balances.totalSavings).toBe(3000);
	expect(balances.total).toBe(13000);

	await removerTransacao(ledger, salary.id);
	const after = await consultarSaldos(ledger, clock);
	expect(after.totalChecking).toBe(0);
	expect(after.totalSavings).toBe(3000);
	expect((await listarTransacoes(ledger)).some((t) => t.id === salary.id)).toBe(false);
});
