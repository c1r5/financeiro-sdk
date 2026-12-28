import { afterEach, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openSqliteStorage } from '../storage/sqlite/index';
import { exportDocument } from './export';
import { importDocument } from './import';
import { serializeDocument } from './write';
import { validateDocument } from './schema';
import { emptyDocument, type DocumentV27 } from './schema';

const dirs: string[] = [];

function tempFile(name = 'ledger.sqlite'): string {
	const dir = mkdtempSync(join(tmpdir(), 'financeiro-sdk-doc-'));
	dirs.push(dir);
	return join(dir, name);
}

afterEach(() => {
	for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function sample(): DocumentV27 {
	const document = emptyDocument();
	document.settings = {
		currency: 'BRL',
		split: { general: 70, debts: 20, reserve: 10 },
		safetyMargin: 15000,
		installments: 'warn'
	};
	document.accounts = [
		{
			id: 'acc_1',
			type: 'checking',
			name: 'Cash',
			description: '',
			openingBalance: 100000,
			active: true,
			createdAt: '2026-01-01T00:00:00.000Z'
		},
		{
			id: 'acc_2',
			type: 'savings',
			name: 'Reserva',
			description: '',
			openingBalance: 200000,
			active: true,
			linkedAccountId: 'acc_1',
			category: 'reserve',
			createdAt: '2026-01-02T00:00:00.000Z'
		}
	];
	document.transactions = [
		{
			id: 'txn_1',
			date: '2026-11-05',
			description: 'Mercado',
			type: 'expense',
			amount: 25000,
			category: 'groceries',
			accountId: 'acc_1',
			createdAt: '2026-11-05T00:00:00.000Z'
		},
		{
			id: 'txn_2',
			date: '2026-11-06',
			description: 'Farmácia',
			type: 'card-expense',
			amount: 3000,
			category: 'pharmacy',
			accountId: 'card_1',
			cardId: 'card_1',
			invoiceReference: '2026-11',
			installment: { current: 1, total: 3 },
			installmentGroupId: 'grp_1',
			createdAt: '2026-11-06T00:00:00.000Z'
		}
	];
	document.cards = [
		{
			id: 'card_1',
			name: 'Nubank',
			limit: 500000,
			closingDay: 10,
			dueDay: 17,
			color: '#8A05BE',
			active: true,
			createdAt: '2026-01-01T00:00:00.000Z'
		}
	];
	document.recurrings = [
		{
			id: 'rec_1',
			name: 'Aluguel',
			category: 'housing',
			type: 'expense',
			expectedAmount: 180000,
			dueDay: 5,
			startsOn: '2026-01-05',
			accountId: 'acc_1',
			active: true,
			statusByMonth: { '2026-11': 'paid' },
			paymentsByMonth: { '2026-11': 'txn_1' },
			paidOnByMonth: { '2026-11': '2026-11-04' },
			paidAmountByMonth: { '2026-11': 180000 },
			createdAt: '2026-01-01T00:00:00.000Z'
		}
	];
	document.forecasts = [
		{
			id: 'fc_1',
			name: 'IPVA',
			amount: 120000,
			type: 'expense',
			frequency: 'monthly',
			date: '2027-01-10',
			category: 'debt',
			accountId: 'acc_1',
			excludedDates: [],
			amountsByDay: {}
		}
	];
	document.budgets = [
		{ category: 'groceries', ceiling: 90000, updatedAt: '2026-11-01T10:00:00.000Z' }
	];
	document.funds = [
		{
			id: 'fund_1',
			name: 'IPVA 2027',
			category: 'taxes',
			target: 240000,
			due: '2027-01-15',
			start: '2026-07-01',
			accountId: 'acc_1',
			active: true,
			createdAt: '2026-07-01T00:00:00.000Z',
			updatedAt: '2026-07-01T00:00:00.000Z',
			movements: [{ id: 'move_1', date: '2026-07-10', amount: 20000, kind: 'accrue', note: 'aporte' }]
		}
	];
	document.reserves = [{ targetMonths: 6, targetDate: '2027-12-31', monthlyContribution: 50000, updatedAt: '2026-12-05T00:00:00.000Z' }];
	document.networth = [
		{ id: 'asset_1', name: 'Apartamento', kind: 'property', value: 50000000, active: true, acquiredOn: '2020-05-01', note: 'Valor informado' }
	];
	document.networthSnapshots = [
		{
			month: '2026-12',
			asOf: '2026-12-05',
			assets: { ledger: 1250000, manual: 3500000, total: 4750000 },
			liabilities: { cards: 150000, debts: 400000, total: 550000 },
			net: 4200000,
			breakdown: [{ id: 'acc_1', name: 'Conta', amount: 1250000, side: 'asset', source: 'account' }],
			createdAt: '2026-12-05T12:00:00.000Z'
		}
	];
	document.closes = [
		{
			month: '2026-11',
			cycle: { start: '2026-11-05', end: '2026-12-04' },
			basis: 'cash',
			status: 'closed',
			planned: 300000,
			actual: 320000,
			variance: -20000,
			varianceBps: -666,
			categories: [
				{
					category: 'groceries',
					planned: 90000,
					actual: 95000,
					variance: -5000,
					varianceBps: -556,
					status: 'over',
					plannedSource: 'budget'
				}
			],
			subtotals: {
				cash: { planned: 300000, actual: 320000 },
				card: { planned: 0, actual: 0 },
				total: { planned: 300000, actual: 320000 }
			},
			note: 'fechado em janeiro',
			openCommitments: 15000,
			warnings: [{ code: 'month_open' }],
			transactions: [
				{
					id: 'txn_1',
					date: '2026-11-05',
					amount: 25000,
					description: 'Mercado',
					source: 'transaction',
					category: 'groceries'
				}
			],
			commitments: [
				{
					id: 'rec_1',
					date: '2026-11-05',
					amount: 15000,
					name: 'Aluguel',
					source: 'recurring',
					category: 'housing'
				}
			]
		}
	];
	document.rollovers = [
		{
			category: 'groceries',
			mode: 'surplus',
			baseCeiling: 90000,
			startMonth: '2026-09',
			history: [{ month: '2026-09', spent: 80000, committed: 5000 }]
		}
	];
	document.debtPlans = [
		{ id: 'debt_1', name: 'Empréstimo', balance: 1200000, monthlyRateBps: 150, minimumPayment: 50000, active: true, dueDay: 10, recurringId: 'rec_1' }
	];
	document.categories = [
		{ value: 'groceries', flow: ['expense'], builtin: true },
		{ value: 'debt', flow: ['expense'], group: 'debt', builtin: true },
		{ value: 'gifts', label: 'Presentes', flow: ['expense'], builtin: false }
	];
	return document;
}

test('exportar monta o documento, importar substitui e exportar de novo devolve o mesmo texto', async () => {
	const document = sample();
	const source = await openSqliteStorage({ file: tempFile() });
	await importDocument(source, document);

	const exported = await exportDocument(source);
	expect(validateDocument(exported)).toBe(true);
	expect(exported.settings).toEqual(document.settings);
	expect(exported.accounts).toEqual(document.accounts);
	expect(exported.transactions).toEqual(document.transactions);
	expect(exported.cards).toEqual(document.cards);
	expect(exported.recurrings).toEqual(document.recurrings);
	expect(exported.forecasts[0]).toMatchObject({
		id: 'fc_1',
		name: 'IPVA',
		amount: 120000,
		frequency: 'monthly',
		date: '2027-01-10',
		category: 'debt'
	});
	expect(exported.budgets).toEqual(document.budgets);
	expect(exported.funds).toEqual(document.funds);
	expect(exported.reserves).toEqual(document.reserves);
	expect(exported.networth).toEqual(document.networth);
	expect(exported.closes).toEqual(document.closes);
	expect(exported.rollovers).toEqual(document.rollovers);
	expect(exported.debtPlans).toEqual(document.debtPlans);
	expect(exported.categories).toEqual(document.categories);
	source.close();

	const targetFile = tempFile();
	const target = await openSqliteStorage({ file: targetFile });
	await importDocument(target, exported);
	const again = await exportDocument(target);
	expect(serializeDocument(again)).toBe(serializeDocument(exported));
	target.close();

	const reopened = await openSqliteStorage({ file: targetFile });
	expect(serializeDocument(await exportDocument(reopened))).toBe(serializeDocument(exported));
	reopened.close();
});

test('o texto exportado é o mesmo que serializeDocument produz para o documento v27', async () => {
	const storage = await openSqliteStorage({ file: ':memory:' });
	const sampleDocument = sample();
	sampleDocument.reserves = [{
		targetMonths: 6,
		targetDate: '2027-12-31',
		monthlyContribution: 50000,
		updatedAt: '2026-12-05T00:00:00.000Z'
	}];
	await importDocument(storage, sampleDocument);
	const exported = await exportDocument(storage);
	const text = serializeDocument(exported);

	expect(JSON.parse(text)).toHaveProperty('version', 27);
	expect(exported.reserves).toEqual(sampleDocument.reserves);
	expect(exported.networth).toEqual(sampleDocument.networth);
	expect(exported.networthSnapshots).toEqual(sampleDocument.networthSnapshots);
	expect(text).toBe(serializeDocument(await exportDocument(storage)));
	expect(text.includes('historicoSimulacoes')).toBe(false);
	storage.close();
});

test('importar substitui o banco em vez de somar ao que já estava lá', async () => {
	const storage = await openSqliteStorage({ file: ':memory:' });
	const full = sample();
	await importDocument(storage, full);

	const smaller: DocumentV27 = {
		...full,
		accounts: [full.accounts[0]!],
		transactions: [full.transactions[0]!],
		cards: [],
		recurrings: [],
		forecasts: [],
		budgets: [],
		funds: [],
		reserves: [],
		networth: [],
		closes: [],
		rollovers: [],
		debtPlans: [],
		networthSnapshots: [],
		categories: []
	};
	await importDocument(storage, smaller);

	const exported = await exportDocument(storage);
	expect(exported.accounts.map((row) => row.id)).toEqual(['acc_1']);
	expect(exported.transactions.map((row) => row.id)).toEqual(['txn_1']);
	expect(exported.cards).toEqual([]);
	expect(exported.categories).toEqual([]);
	expect(exported.settings).toEqual(full.settings);
	storage.close();
});

test('importar snapshots v26 substitui somente a chave mensal e preserva o restante', async () => {
	const storage = await openSqliteStorage({ file: ':memory:' });
	const document = sample();
	await importDocument(storage, document);
	const changed = sample();
	changed.networthSnapshots[0] = { ...changed.networthSnapshots[0]!, net: 4300000 };
	changed.networthSnapshots.push({ ...changed.networthSnapshots[0]!, month: '2026-11', net: 4000000 });
	await importDocument(storage, changed);
	const exported = await exportDocument(storage);
	expect(exported.networthSnapshots.map((row) => row.month)).toEqual(['2026-11', '2026-12']);
	expect(exported.networthSnapshots[1]?.net).toBe(4300000);
	await storage.close();
});

test('importar falha no meio e deixa o banco como estava', async () => {
	const storage = await openSqliteStorage({ file: ':memory:' });
	await importDocument(storage, sample());
	const before = serializeDocument(await exportDocument(storage));

	const broken = sample();
	broken.cards = [{ ...broken.cards[0]!, name: 'Inter' }];
	// O teto negativo é barrado pelo CHECK do banco, então o import inteiro
	// volta atrás em vez de deixar o banco pela metade.
	broken.budgets = [{ category: 'groceries', ceiling: -1 }];

	await expect(importDocument(storage, broken)).rejects.toThrow();
	expect(serializeDocument(await exportDocument(storage))).toBe(before);
	storage.close();
});
