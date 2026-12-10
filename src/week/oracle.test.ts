import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expectEqual } from '../__fixtures__/expect';
import { collectCommitted, collectRealized, type BandInput } from '../band/collect';
import type { Card } from '../card/card';
import { openingIncome, resolveCycle, salaryCalendar, type CycleInput } from '../cycle/resolve';
import type { Forecast } from '../forecast/forecast';
import type { Account } from '../ledger/domain/account';
import type { Transaction, TransactionCategory } from '../ledger/domain/transaction';
import type { Recurring } from '../recurring/recurring';
import { weekBounds, type WeekMode } from './bounds';
import { overtakeRule } from './overtake';

const FIXTURES = join(import.meta.dir, '..', '__fixtures__', 'week');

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

interface WeekData {
	month: string;
	asOf: string;
	weekStart: string;
	weekEnd: string;
	days: number;
	cap: number;
	spent: number;
	committed: number;
	remaining: number;
	percent: number | null;
	average: number;
	threshold: number;
	overage: number;
	nextWeekDeduction: number;
	nextWeekCap: number;
	dailyLimitNet: number;
	status: string;
	weekStartMode: WeekMode;
}

interface Query {
	month: string;
	date: string;
	cycle: { start: string; end: string; daysRemaining: number };
	lines: string[];
	data: WeekData;
}

interface Capture {
	cli: { package: string; version: string; commit: string };
	scenario: string;
	steps: string[][];
	dump: {
		accounts: AccountRow[];
		transactions: TransactionRow[];
		recurrings: RecurringRow[];
		forecasts: ForecastRow[];
		cards: CardRow[];
	};
	queries: Query[];
}

/**
 * O CLI fala português nas categorias; o SDK é inglês. O mapa existe só para a
 * fixture continuar sendo o texto exato que o CLI gravou.
 */
const CATEGORIES: Record<string, TransactionCategory> = {
	salario: 'salary',
	mercado: 'groceries',
	moradia: 'housing'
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

/** A janela semanal com o gasto e o comprometido que o CLI somou. */
function window(input: BandInput, query: Query) {
	const bounds = weekBounds(input.cycle, query.data.asOf, query.data.weekStartMode);
	const within = (date: string): boolean => date >= bounds.start && date <= bounds.end;
	const realized = collectRealized(input);
	const committed = collectCommitted(input);
	return {
		bounds,
		spent: realized.expenses.filter((item) => within(item.date)).reduce((total, item) => total + item.amount, 0),
		committed: committed.commitments.filter((item) => within(item.date)).reduce((total, item) => total + item.amount, 0)
	};
}

describe('a semana reproduz a saída capturada do CLI', () => {
	test('as capturas vêm do CLI 0.4.3 e cobrem os casos da issue', () => {
		expect(captures.length).toBeGreaterThanOrEqual(8);
		for (const { capture } of captures) {
			expect(capture.cli.package).toBe('financeiro-cli');
			expect(capture.cli.version).toBe('0.4.3');
			expect(capture.cli.commit).toMatch(/^[0-9a-f]{7,}$/);
			expect(capture.dump.cards).toEqual([]);
			expect(capture.dump.forecasts).toEqual([]);
		}
		const scenarios = captures.map(({ capture }) => capture.scenario);
		for (const required of [
			'two-cycles',
			'cross-cycle',
			'cycle-end',
			'mon-wednesday',
			'overtake-zero',
			'before-cycle',
			'near-90',
			'zero-limit',
			'committed'
		]) {
			expect(scenarios).toContain(required);
		}
	});

	for (const { file, capture } of captures) {
		test(`${file}: limites, média, excesso e capacidade batem com o CLI`, () => {
			const differences: string[] = [];
			for (const query of capture.queries) {
				const label = `${capture.scenario} ${query.date} ${query.data.weekStartMode}`;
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
				const band: BandInput = {
					accounts: capture.dump.accounts.map(toAccount),
					transactions: capture.dump.transactions.map(toTransaction),
					recurrings: capture.dump.recurrings.map(toRecurring),
					forecasts: capture.dump.forecasts.map(toForecast),
					cards: capture.dump.cards.map(toCard),
					cycle,
					basis: 'cash+card',
					asOf: query.date
				};
				const seen = window(band, query);
				const data = query.data;
				const rule = overtakeRule({
					spent: seen.spent,
					days: seen.bounds.days,
					dailyLimitNet: data.dailyLimitNet,
					threshold: data.threshold
				});
				const actual = {
					cycle: { start: cycle.start, end: cycle.end },
					week: seen.bounds,
					spent: seen.spent,
					committed: seen.committed,
					average: rule.average,
					overage: rule.overage,
					nextWeekCap: rule.nextWeekCap
				};
				const wanted = {
					cycle: { start: query.cycle.start, end: query.cycle.end },
					week: { start: data.weekStart, end: data.weekEnd, days: data.days },
					spent: data.spent,
					committed: data.committed,
					average: data.average,
					overage: data.overage,
					nextWeekCap: data.nextWeekCap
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

	test('o status bate com o CLI quando não há comprometido na janela', () => {
		const differences: string[] = [];
		for (const { capture } of captures) {
			for (const query of capture.queries) {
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
				const band: BandInput = {
					accounts: capture.dump.accounts.map(toAccount),
					transactions: capture.dump.transactions.map(toTransaction),
					recurrings: capture.dump.recurrings.map(toRecurring),
					forecasts: capture.dump.forecasts.map(toForecast),
					cards: capture.dump.cards.map(toCard),
					cycle,
					basis: 'cash+card',
					asOf: query.date
				};
				const seen = window(band, query);
				// O CLI desconta o comprometido do saldo antes do status; o SDK não
				// recebe esse valor, então a comparação fica no realizado.
				if (seen.committed !== 0) continue;
				const rule = overtakeRule({
					spent: seen.spent,
					days: seen.bounds.days,
					dailyLimitNet: query.data.dailyLimitNet,
					threshold: query.data.threshold
				});
				if (rule.status !== query.data.status) {
					differences.push(
						`${capture.scenario} ${query.date} ${query.data.weekStartMode}: ` +
							`esperado ${query.data.status}, recebido ${rule.status}`
					);
				}
			}
		}
		expect(differences).toEqual([]);
	});
});
