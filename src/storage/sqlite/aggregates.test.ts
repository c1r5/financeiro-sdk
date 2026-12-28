import { afterEach, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Card } from '../../card/card';
import type { Recurring } from '../../recurring/recurring';
import type { Forecast } from '../../forecast/forecast';
import type { CategoryBudget } from '../../budget/consumption';
import type { Fund } from '../../fund/fund';
import type { PlannedDebt } from '../../debt/plan';
import type { Category } from '../../categories/catalog';
import type { CloseRecord, NetWorthAsset, NetWorthSnapshot, ReserveTarget, StoredRollover } from '../../document/schema';
import { openSqliteStorage } from './index';

const dirs: string[] = [];

function tempFile(name = 'ledger.sqlite'): string {
	const dir = mkdtempSync(join(tmpdir(), 'financeiro-sdk-aggregates-'));
	dirs.push(dir);
	return join(dir, name);
}

afterEach(() => {
	for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const card: Card = {
	id: 'card_1',
	name: 'Nubank',
	limit: 500000,
	closingDay: 10,
	dueDay: 17,
	color: '#8A05BE',
	active: true,
	createdAt: '2026-01-01T00:00:00.000Z'
};

const recurring: Recurring = {
	id: 'rec_1',
	name: 'Aluguel',
	category: 'housing',
	type: 'expense',
	expectedAmount: 180000,
	dueDay: 5,
	startsOn: '2026-01-05',
	endsOn: '2026-12-05',
	accountId: 'acc_1',
	cardId: 'card_1',
	active: true,
	removedAt: '2026-06-01',
	statusByMonth: { '2026-01': 'scheduled', '2026-02': 'paid' },
	paymentsByMonth: { '2026-02': 'txn_9' },
	paidOnByMonth: { '2026-02': '2026-02-04' },
	paidAmountByMonth: { '2026-02': 179000 },
	createdAt: '2026-01-01T00:00:00.000Z'
};

const forecast: Forecast = {
	id: 'fc_1',
	name: 'IPVA',
	amount: 120000,
	type: 'expense',
	frequency: 'monthly',
	weekdays: [2, 4],
	endsOn: '2027-03-10',
	statusByDay: { '2026-12-10': 'paid' },
	paymentsByDay: { '2027-01-10': 'txn_10' },
	paidOnByDay: { '2027-01-10': '2027-01-09' },
	paidAmountByDay: { '2027-01-10': 118000 },
	amountsByDay: { '2027-01-10': 118000 },
	excludedDates: ['2027-02-10'],
	date: '2026-12-10',
	category: 'debt',
	accountId: 'acc_1'
};

const budget: CategoryBudget = {
	category: 'groceries',
	ceiling: 90000,
	updatedAt: '2026-11-01T10:00:00.000Z'
};

const fund: Fund = {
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
	movements: [
		{ id: 'movement_1', date: '2026-07-10', amount: 20000, kind: 'accrue' },
		{ id: 'movement_2', date: '2026-08-10', amount: 10000, kind: 'spend' }
	]
};

const reserves: ReserveTarget[] = [
	{ targetMonths: 6, targetDate: '2027-12-31', monthlyContribution: 50000, updatedAt: '2026-12-05T00:00:00.000Z' },
	{ targetMonths: 12, monthlyContribution: 0, updatedAt: '' }
];

const networth: NetWorthAsset = {
	id: 'asset_1',
	name: 'Apartamento',
	kind: 'property',
	value: 50000000,
	active: true,
	acquiredOn: '2020-05-01',
	note: 'Valor informado'
};

const networthSnapshot: NetWorthSnapshot = {
	month: '2026-12',
	asOf: '2026-12-05',
	assets: { ledger: 1250000, manual: 3500000, total: 4750000 },
	liabilities: { cards: 150000, debts: 400000, total: 550000 },
	net: 4200000,
	breakdown: [
		{ id: 'acc_1', name: 'Conta', amount: 1250000, side: 'asset', source: 'account' },
		{ id: 'card_1', name: 'Cartão', amount: -150000, side: 'liability', source: 'card' }
	],
	createdAt: '2026-12-05T12:00:00.000Z'
};

const close: CloseRecord = {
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
	note: 'fechado',
	openCommitments: 15000,
	warnings: [{ code: 'month_open' }],
	closedAt: '2026-12-01T10:00:00.000Z',
	transactions: [
		{
			id: 'txn_1',
			date: '2026-11-05',
			amount: 90000,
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
};

const rollover: StoredRollover = {
	category: 'groceries',
	mode: 'surplus',
	baseCeiling: 90000,
	cap: 45000,
	reserveAccountId: 'acc_reserve',
	startMonth: '2026-09',
	history: [{ month: '2026-09', spent: 80000, committed: 5000 }],
	sweeps: [{ month: '2026-10', amount: 13000, transactionId: 'txn_sweep' }]
};

const debt: PlannedDebt = {
	id: 'debt_1',
	name: 'Empréstimo',
	balance: 1200000,
	monthlyRateBps: 150,
	minimumPayment: 50000,
	active: true,
	dueDay: 10,
	recurringId: 'rec_1'
};

const catalog: Category[] = [
	{ value: 'groceries', flow: ['expense'], builtin: true },
	{ value: 'debt', flow: ['expense'], group: 'debt', builtin: true }
];

test('todos os agregados restantes fazem ida e volta pelo arquivo', async () => {
	const file = tempFile();
	const first = await openSqliteStorage({ file });

	await first.cards.save(card);
	await first.recurrings.save(recurring);
	await first.forecasts.save(forecast);
	await first.budgets.save(budget);
	await first.funds.save(fund);
	await first.reserves.save(reserves);
	await first.networth.save(networth);
	await first.networthSnapshots.save(networthSnapshot);
	await first.closes.save(close);
	await first.rollovers.save(rollover);
	await first.debtPlans.save(debt);
	await first.categories.save(catalog);
	first.close();

	const second = await openSqliteStorage({ file });

	expect(await second.cards.list()).toEqual([card]);
	expect(await second.cards.find('card_1')).toEqual(card);
	expect(await second.cards.find('missing')).toBeNull();

	expect(await second.recurrings.list()).toEqual([recurring]);
	expect(await second.recurrings.find('rec_1')).toEqual(recurring);

	expect(await second.forecasts.list()).toEqual([forecast]);
	expect(await second.forecasts.find('fc_1')).toEqual(forecast);

	expect(await second.budgets.list()).toEqual([budget]);
	expect(await second.budgets.find('groceries')).toEqual(budget);
	expect(await second.budgets.find('missing')).toBeNull();

	expect(await second.funds.list()).toEqual([fund]);
	expect(await second.funds.find('fund_1')).toEqual(fund);

	expect(await second.reserves.read()).toEqual(reserves);

	expect(await second.networth.list()).toEqual([networth]);
	expect(await second.networth.find('asset_1')).toEqual(networth);
	expect(await second.networthSnapshots.list()).toEqual([networthSnapshot]);
	expect(await second.networthSnapshots.find('2026-12')).toEqual(networthSnapshot);

	expect(await second.closes.list()).toEqual([close]);
	expect(await second.closes.find('2026-11')).toEqual(close);

	expect(await second.rollovers.list()).toEqual([rollover]);
	expect(await second.rollovers.find('groceries')).toEqual(rollover);

	expect(await second.debtPlans.list()).toEqual([debt]);
	expect(await second.debtPlans.find('debt_1')).toEqual(debt);

	expect(await second.categories.read()).toEqual(catalog);

	second.close();
});

	test('debt plan storage preserva atividade, dia e recorrência vinculada', async () => {
		const storage = await openSqliteStorage({ file: ':memory:' });
		const extended: PlannedDebt = {
			...debt,
			active: false,
			dueDay: 17,
			recurringId: 'rec_loan'
		};
		await storage.debtPlans.save(extended);
		expect(await storage.debtPlans.find(extended.id)).toEqual(extended);
		expect(await storage.debtPlans.list()).toEqual([extended]);
		await storage.close();
	});

	test('snapshots do patrimônio persistem por mês e assets preservam metadados', async () => {
		const storage = await openSqliteStorage({ file: ':memory:' });
		await storage.networth.save(networth);
		await storage.networthSnapshots.save(networthSnapshot);
		await storage.networthSnapshots.save({ ...networthSnapshot, month: '2026-11', net: 4000000 });

		expect((await storage.networth.find('asset_1'))?.acquiredOn).toBe('2020-05-01');
		expect((await storage.networth.find('asset_1'))?.note).toBe('Valor informado');
		expect(await storage.networthSnapshots.find('2026-12')).toEqual(networthSnapshot);
		expect((await storage.networthSnapshots.list()).map((row) => row.month)).toEqual(['2026-11', '2026-12']);

		const replacement = { ...networthSnapshot, net: 4100000 };
		await storage.networthSnapshots.save(replacement);
		expect(await storage.networthSnapshots.find('2026-12')).toEqual(replacement);
		await storage.networthSnapshots.remove('2026-11');
		expect(await storage.networthSnapshots.find('2026-11')).toBeNull();
		expect((await storage.networthSnapshots.list()).map((row) => row.month)).toEqual(['2026-12']);
		await storage.close();
	});

test('fund storage preserva conta, atividade, timestamps e metadados dos movimentos', async () => {
	const storage = await openSqliteStorage({ file: ':memory:' });
	const extended: Fund = {
		...fund,
		accountId: 'acc_1',
		active: true,
		createdAt: '2026-12-05T12:00:00.000Z',
		updatedAt: '2026-12-06T12:00:00.000Z',
		movements: [
			{ id: 'move_1', date: '2026-12-05', amount: 90000, kind: 'accrue', note: 'Dezembro' },
			{ id: 'move_2', date: '2027-01-02', amount: 90000, kind: 'accrue', transactionId: 'txn_1' }
		]
	};
	await storage.funds.save(extended);
	expect(await storage.funds.find(extended.id)).toEqual(extended);
	expect(await storage.funds.list()).toEqual([extended]);
	await storage.close();
});

test('o upsert substitui o registro anterior sem duplicar', async () => {
	const storage = await openSqliteStorage({ file: ':memory:' });

	await storage.cards.save(card);
	await storage.cards.save({ ...card, name: 'Inter', limit: 300000 });
	expect(await storage.cards.list()).toEqual([{ ...card, name: 'Inter', limit: 300000 }]);

	await storage.budgets.save(budget);
	await storage.budgets.save({ ...budget, ceiling: 120000, updatedAt: '2026-11-02T10:00:00.000Z' });
	expect(await storage.budgets.list()).toEqual([
		{ ...budget, ceiling: 120000, updatedAt: '2026-11-02T10:00:00.000Z' }
	]);

	await storage.budgets.save({ category: 'food', ceiling: 50000 });
	const generated = await storage.budgets.find('food');
	expect(generated?.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);

	await storage.rollovers.save(rollover);
	await storage.rollovers.save({ ...rollover, mode: 'full', cap: undefined });
	expect((await storage.rollovers.find('groceries'))?.mode).toBe('full');
	expect((await storage.rollovers.find('groceries'))?.cap).toBeUndefined();

	await storage.rollovers.save({ ...rollover, sweeps: undefined, reserveAccountId: undefined });
	const cleared = await storage.rollovers.find('groceries');
	expect(cleared?.sweeps).toBeUndefined();
	expect(cleared?.reserveAccountId).toBeUndefined();

	await storage.reserves.save(reserves);
	expect(await storage.reserves.read()).toEqual(reserves);
	await storage.reserves.save([{ targetMonths: 3, monthlyContribution: 0, updatedAt: '' }]);
	expect(await storage.reserves.read()).toEqual([{ targetMonths: 3, monthlyContribution: 0, updatedAt: '' }]);

	await storage.categories.save(catalog);
	await storage.categories.save([catalog[0]!]);
	expect(await storage.categories.read()).toEqual([catalog[0]!]);

	storage.close();
});

test('remove apaga o registro e mantém o resto', async () => {
	const storage = await openSqliteStorage({ file: ':memory:' });

	await storage.cards.save(card);
	await storage.cards.save({ ...card, id: 'card_2', name: 'Inter' });
	await storage.cards.remove('card_1');
	expect((await storage.cards.list()).map((row) => row.id)).toEqual(['card_2']);

	await storage.closes.save(close);
	await storage.closes.save({ ...close, month: '2026-12' });
	await storage.closes.remove('2026-11');
	expect((await storage.closes.list()).map((row) => row.month)).toEqual(['2026-12']);

	await storage.debtPlans.save(debt);
	await storage.debtPlans.remove('debt_1');
	expect(await storage.debtPlans.list()).toEqual([]);

	storage.close();
});
