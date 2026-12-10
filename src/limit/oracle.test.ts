import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { collectCommitted, collectRealized } from '../band/collect';
import { expectEqual } from '../__fixtures__/expect';
import type { Card } from '../card/card';
import {
	baseIncome,
	openingIncome,
	resolveCycle,
	salaryCalendar,
	type CycleInput
} from '../cycle/resolve';
import type { Forecast } from '../forecast/forecast';
import type { Account } from '../ledger/domain/account';
import type { Transaction, TransactionCategory } from '../ledger/domain/transaction';
import type { Recurring } from '../recurring/recurring';
import { bucket, dailyLimit } from './daily';
import { netLimit } from './net';
import { limitWarnings } from './warnings';

const FIXTURES = join(import.meta.dir, '..', '__fixtures__', 'limit');

/** Rendimento geral das `settings` do CLI 0.4.3: 70% do salário. */
const GENERAL_PERCENT = 70;

interface TransactionRow {
	id: string;
	date: string;
	description: string;
	type: Transaction['type'];
	amount: number;
	category: string;
	accountId: string;
	destinationAccountId: string | null;
	cardId: string | null;
	invoiceReference: string | null;
	createdAt: string;
}

interface RecurringRow {
	id: string;
	name: string;
	category: string;
	type: Recurring['type'];
	expectedAmount: number;
	dueDay: number;
	startsOn: string;
	endsOn: string | null;
	accountId: string;
	cardId: string | null;
	active: number;
	statusByMonth: string;
	paymentsByMonth: string;
	createdAt: string;
}

interface ForecastRow {
	id: string;
	name: string;
	amount: number;
	type: Forecast['type'];
	frequency: Forecast['frequency'];
	weekdays: string | null;
	endsOn: string | null;
	statusByDay: string;
	paymentsByDay: string;
	amountsByDay: string;
	excludedDates: string;
	date: string;
	category: string;
	accountId: string;
}

interface AccountRow {
	id: string;
	type: Account['type'];
	name: string;
	description: string;
	openingBalance: number;
	active: number;
	category: string | null;
	createdAt: string;
}

interface CardRow {
	id: string;
	name: string;
	limitAmount: number;
	closingDay: number;
	dueDay: number;
	active: number;
	createdAt: string;
}

interface Capture {
	cli: { package: string; version: string; commit: string };
	scenario: string;
	dump: {
		accounts: AccountRow[];
		transactions: TransactionRow[];
		recurrings: RecurringRow[];
		forecasts: ForecastRow[];
		cards: CardRow[];
	};
	queries: Array<{
		month: string;
		date: string;
		lines: string[];
		data: {
			cycle: { start: string; end: string; daysRemaining: number };
			income: { amount: number; source: string };
			general: { percent: number; ceiling: number };
			committed: number;
			spent: number;
			spentCash: number;
			remaining: number;
			dailyLimit: number;
			debts: { total: number; ceiling: number; excess: number };
			reserve: { contributed: number; ceiling: number; excess: number };
			netRemaining: number;
			dailyLimitNet: number;
			warnings: string[];
		};
	}>;
}

/**
 * O CLI fala português nas categorias; o SDK é inglês. O mapa existe só para a
 * fixture continuar sendo o texto exato que o CLI gravou.
 */
const CATEGORIES: Record<string, TransactionCategory> = {
	salario: 'salary',
	moradia: 'housing',
	mercado: 'groceries',
	divida: 'debt',
	contas: 'utilities',
	transferencia: 'transfer'
};

function category(value: string): TransactionCategory {
	const known = CATEGORIES[value];
	if (known === undefined) throw new Error(`categoria sem mapa: ${value}`);
	return known;
}

function toTransaction(row: TransactionRow): Transaction {
	const transaction: Transaction = {
		id: row.id,
		date: row.date,
		description: row.description,
		type: row.type,
		amount: row.amount,
		category: category(row.category),
		accountId: row.accountId,
		createdAt: row.createdAt
	};
	if (row.destinationAccountId !== null) transaction.destinationAccountId = row.destinationAccountId;
	if (row.cardId !== null) transaction.cardId = row.cardId;
	if (row.invoiceReference !== null) transaction.invoiceReference = row.invoiceReference;
	return transaction;
}

function toRecurring(row: RecurringRow): Recurring {
	const recurring: Recurring = {
		id: row.id,
		name: row.name,
		category: category(row.category),
		type: row.type,
		expectedAmount: row.expectedAmount,
		dueDay: row.dueDay,
		startsOn: row.startsOn,
		accountId: row.accountId,
		active: row.active === 1,
		statusByMonth: JSON.parse(row.statusByMonth) as Recurring['statusByMonth'],
		paymentsByMonth: JSON.parse(row.paymentsByMonth) as Record<string, string>,
		createdAt: row.createdAt
	};
	if (row.endsOn !== null) recurring.endsOn = row.endsOn;
	if (row.cardId !== null) recurring.cardId = row.cardId;
	return recurring;
}

function toForecast(row: ForecastRow): Forecast {
	const forecast: Forecast = {
		id: row.id,
		name: row.name,
		amount: row.amount,
		type: row.type,
		frequency: row.frequency,
		date: row.date,
		category: category(row.category),
		statusByDay: JSON.parse(row.statusByDay) as Record<string, 'paid'>,
		paymentsByDay: JSON.parse(row.paymentsByDay) as Record<string, string>,
		amountsByDay: JSON.parse(row.amountsByDay) as Record<string, number>,
		excludedDates: JSON.parse(row.excludedDates) as string[]
	};
	if (row.weekdays !== null) forecast.weekdays = JSON.parse(row.weekdays) as number[];
	if (row.endsOn !== null) forecast.endsOn = row.endsOn;
	return forecast;
}

function toAccount(row: AccountRow): Account {
	const account: Account = {
		id: row.id,
		type: row.type,
		name: row.name,
		description: row.description,
		openingBalance: row.openingBalance,
		active: row.active === 1,
		createdAt: row.createdAt
	};
	if (row.category !== null) account.category = row.category as Account['category'];
	return account;
}

function toCard(row: CardRow): Card {
	return {
		id: row.id,
		name: row.name,
		limit: row.limitAmount,
		closingDay: row.closingDay,
		dueDay: row.dueDay,
		color: 'blue',
		active: row.active === 1,
		createdAt: row.createdAt
	};
}

const captures: Array<{ file: string; capture: Capture }> = readdirSync(FIXTURES)
	.filter((file) => file.endsWith('.json'))
	.sort()
	.map((file) => ({
		file,
		capture: JSON.parse(readFileSync(join(FIXTURES, file), 'utf8')) as Capture
	}));

describe('o limite reproduz a saída capturada do CLI', () => {
	test('as capturas vêm do CLI 0.4.3 e cobrem os casos mínimos', () => {
		expect(captures.length).toBeGreaterThanOrEqual(7);
		for (const { capture } of captures) {
			expect(capture.cli.package).toBe('financeiro-cli');
			expect(capture.cli.version).toBe('0.4.3');
			expect(capture.cli.commit).toMatch(/^[0-9a-f]{7,}$/);
		}
		const scenarios = captures.map(({ capture }) => capture.scenario);
		for (const required of [
			'rfc018',
			'excess-over-remaining',
			'no-income',
			'cycle-not-started',
			'cycle-ended',
			'missing-payment',
			'reserve-excess'
		]) {
			expect(scenarios).toContain(required);
		}
	});

	for (const { file, capture } of captures) {
		test(`${file}: sobra, limite bruto, líquido e avisos batem com o CLI`, () => {
			const differences: string[] = [];
			for (const query of capture.queries) {
				const label = `${capture.scenario} ${query.date}`;
				const data = query.data;
				const cycleInput: CycleInput = {
					month: query.month,
					asOf: query.date,
					recurrings: capture.dump.recurrings.map(toRecurring),
					forecasts: capture.dump.forecasts.map(toForecast),
					transactions: capture.dump.transactions.map(toTransaction)
				};
				const cycle = resolveCycle({
					...cycleInput,
					income: openingIncome(cycleInput),
					salaryDates: salaryCalendar(cycleInput)
				});
				const band = {
					accounts: capture.dump.accounts.map(toAccount),
					transactions: capture.dump.transactions.map(toTransaction),
					recurrings: capture.dump.recurrings.map(toRecurring),
					forecasts: capture.dump.forecasts.map(toForecast),
					cards: capture.dump.cards.map(toCard),
					cycle,
					basis: 'cash+card' as const,
					asOf: query.date
				};
				const realized = collectRealized(band);
				const committed = collectCommitted(band);
				const income = baseIncome(cycleInput, cycle).amount;
				const ceiling = bucket(income, GENERAL_PERCENT);
				const remaining = ceiling - realized.total - committed.total;
				// Dívida e aporte acima do balde ainda não têm módulo no SDK: entram
				// pela captura, e o que o SDK refaz é a sobra, os limites e os avisos.
				const net = netLimit({
					remaining,
					debtsExcess: data.debts.excess,
					reserveExcess: data.reserve.excess,
					daysRemaining: cycle.daysRemaining
				});
				const warnings = limitWarnings({
					income,
					remaining,
					debtsExcess: data.debts.excess,
					reserveExcess: data.reserve.excess,
					cycle,
					asOf: query.date,
					missingPayment: realized.missingPayment,
					noNextIncome: cycle.noNextIncome
				});
				const actual = {
					cycle: {
						start: cycle.start,
						end: cycle.end,
						daysRemaining: cycle.daysRemaining,
						includesToday: true
					},
					ceiling,
					remaining,
					dailyLimit: dailyLimit(remaining, cycle.daysRemaining),
					netRemaining: net.netRemaining,
					dailyLimitNet: net.dailyLimitNet,
					warnings
				};
				const wanted = {
					cycle: data.cycle,
					ceiling: data.general.ceiling,
					remaining: data.remaining,
					dailyLimit: data.dailyLimit,
					netRemaining: data.netRemaining,
					dailyLimitNet: data.dailyLimitNet,
					warnings: data.warnings
				};
				try {
					expectEqual(actual, wanted, label);
				} catch (failure) {
					differences.push((failure as Error).message);
				}
			}
			expect(differences).toEqual([]);
		});
	}

	test('a fixture da RFC-018 traz os quatro números da issue', () => {
		const capture = captures.find(({ capture }) => capture.scenario === 'rfc018')?.capture;
		expect(capture).toBeDefined();
		if (capture === undefined) return;
		const data = capture.queries[0]?.data;
		expect(data?.cycle.daysRemaining).toBe(31);
		expect(data?.debts.excess).toBe(120_000);
		expect(data?.reserve.excess).toBe(13_000);
		expect(data?.netRemaining).toBe(142_000);
		expect(data?.dailyLimitNet).toBe(4580);
		expect(data?.warnings).toEqual(['debt_excess', 'reserve_excess']);

		const net = netLimit({
			remaining: data?.remaining ?? 0,
			debtsExcess: 120_000,
			reserveExcess: 13_000,
			daysRemaining: 31
		});
		expect(net).toEqual({ netRemaining: 142_000, dailyLimitNet: 4580 });
	});

	test('o caso de piso zera o líquido e o CLI concorda', () => {
		const capture = captures.find(
			({ capture }) => capture.scenario === 'excess-over-remaining'
		)?.capture;
		expect(capture).toBeDefined();
		if (capture === undefined) return;
		const data = capture.queries[0]?.data;
		expect(data?.remaining).toBe(70_000);
		expect(data?.debts.excess).toBe(180_000);
		expect(data?.netRemaining).toBe(0);
		expect(data?.dailyLimitNet).toBe(0);
		expect(data?.warnings).toEqual(['debt_excess', 'net_negative']);

		const net = netLimit({
			remaining: 70_000,
			debtsExcess: 180_000,
			reserveExcess: 0,
			daysRemaining: 31
		});
		expect(net).toEqual({ netRemaining: 0, dailyLimitNet: 0 });
	});
});
