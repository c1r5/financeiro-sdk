import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expectEqual } from '../__fixtures__/expect';
import type { Forecast } from '../forecast/forecast';
import type { Transaction, TransactionCategory } from '../ledger/domain/transaction';
import type { Recurring } from '../recurring/recurring';
import {
	baseIncome,
	cardWindow,
	openingIncome,
	resolveCycle,
	salaryCalendar,
	salaryDatesInMonth,
	type CycleInput,
	type IncomeSource
} from './resolve';

const FIXTURES = join(import.meta.dir, '..', '__fixtures__', 'cycle');

interface SalaryRow {
	id: string;
	date: string;
	description: string;
	type: Transaction['type'];
	amount: number;
	category: string;
	accountId: string;
	cardId: string | null;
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
	weekdays: number[] | null;
	endsOn: string | null;
	statusByDay: string;
	paymentsByDay: string;
	amountsByDay: string;
	excludedDates: string;
	date: string;
	category: string;
	accountId: string;
}

interface Capture {
	cli: { package: string; version: string; commit: string };
	scenario: string;
	dump: {
		transactions: SalaryRow[];
		recurrings: RecurringRow[];
		forecasts: ForecastRow[];
		cards: Array<{ id: string }>;
	};
	queries: Array<{
		month: string;
		date: string;
		flags: string[];
		daily: {
			envelope: {
				data: {
					cycle: { start: string; end: string; daysRemaining: number };
					income: { amount: number; source: 'actual' | 'planned' };
					spentCard: number;
					warnings: string[];
				};
			};
		};
	}>;
}

/**
 * O CLI fala português nas categorias e nos códigos; o SDK é inglês. O mapa
 * existe só para a fixture continuar sendo o texto exato que o CLI gravou.
 */
const CATEGORIES: Record<string, TransactionCategory> = {
	salario: 'salary',
	moradia: 'housing',
	farmacia: 'pharmacy'
};

function category(value: string): TransactionCategory {
	const known = CATEGORIES[value];
	if (known === undefined) throw new Error(`categoria sem mapa: ${value}`);
	return known;
}

function toTransaction(row: SalaryRow): Transaction {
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
	if (row.cardId !== null) transaction.cardId = row.cardId;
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
	if (row.weekdays !== null) forecast.weekdays = row.weekdays;
	if (row.endsOn !== null) forecast.endsOn = row.endsOn;
	return forecast;
}

function cycleInput(capture: Capture, month: string, date: string, flags: string[]): CycleInput {
	const salaryFlag = flags.indexOf('--salary-date');
	const input: CycleInput = {
		month,
		asOf: date,
		recurrings: capture.dump.recurrings.map(toRecurring),
		forecasts: capture.dump.forecasts.map(toForecast),
		transactions: capture.dump.transactions.map(toTransaction)
	};
	if (salaryFlag !== -1) input.salaryDate = flags[salaryFlag + 1];
	return input;
}

/** O CLI chama de `actual` o que o SDK chama de `real`; zero é `none`. */
function expectedSource(amount: number, source: string): IncomeSource {
	if (amount === 0) return 'none';
	if (source === 'actual') return 'real';
	if (source === 'planned') return 'planned';
	throw new Error(`fonte sem mapa: ${source}`);
}

const captures: Array<{ file: string; capture: Capture }> = readdirSync(FIXTURES)
	.filter((file) => file.endsWith('.json'))
	.sort()
	.map((file) => ({
		file,
		capture: JSON.parse(readFileSync(join(FIXTURES, file), 'utf8')) as Capture
	}));

describe('o ciclo reproduz a saída capturada do CLI', () => {
	test('as capturas vêm do CLI 0.4.3 e cobrem os casos mínimos', () => {
		expect(captures.length).toBeGreaterThanOrEqual(5);
		for (const { capture } of captures) {
			expect(capture.cli.package).toBe('financeiro-cli');
			expect(capture.cli.version).toBe('0.4.3');
			expect(capture.cli.commit).toMatch(/^[0-9a-f]{7,}$/);
		}
		const scenarios = captures.map(({ capture }) => capture.scenario);
		for (const required of [
			'single-salary',
			'two-salaries',
			'salary-day-31',
			'no-income-ahead',
			'salary-date'
		]) {
			expect(scenarios).toContain(required);
		}
		const queries = captures.reduce((total, { capture }) => total + capture.queries.length, 0);
		expect(queries).toBeGreaterThanOrEqual(40);
	});

	for (const { file, capture } of captures) {
			test(`${file}: ciclo, dias restantes, renda e aviso batem com o CLI`, () => {
			const differences: string[] = [];
			for (const query of capture.queries) {
				const input = cycleInput(capture, query.month, query.date, query.flags);
				const expected = query.daily.envelope.data;
				const cycle = resolveCycle({
					...input,
					income: openingIncome(input),
					salaryDates: salaryCalendar(input)
				});
				const income = baseIncome(input, cycle);
				const label = `${capture.scenario} ${query.month} ${query.date} ${query.flags.join(' ')}`;
				const actual = {
					cycle: { start: cycle.start, end: cycle.end, daysRemaining: cycle.daysRemaining },
					income: { amount: income.amount, source: income.source },
					noNextIncome: cycle.noNextIncome
				};
				const wanted = {
					cycle: {
						start: expected.cycle.start,
						end: expected.cycle.end,
						daysRemaining: expected.cycle.daysRemaining
					},
					income: {
						amount: expected.income.amount,
						source: expectedSource(expected.income.amount, expected.income.source)
					},
					noNextIncome: expected.warnings.includes('no_next_income')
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

	test('a janela do cartão bate com o gasto de cartão capturado', () => {
		const differences: string[] = [];
		for (const { capture } of captures) {
			if (capture.dump.cards.length === 0) continue;
			for (const query of capture.queries) {
				const input = cycleInput(capture, query.month, query.date, query.flags);
				const cycle = resolveCycle({
					...input,
					income: openingIncome(input),
					salaryDates: salaryCalendar(input)
				});
				// `cardWindowFor` do CLI ignora `--salary-date`: a lista é sempre a
				// do mês, real quando há real e planejada quando não há.
				const window = cardWindow({
					cycle,
					salaryDates: salaryDatesInMonth(input, query.month),
					month: query.month
				});
				const spent = capture.dump.transactions
					.filter(
						(row) =>
							row.type === 'card-expense' &&
							row.date >= window.start &&
							row.date <= window.end &&
							row.date <= query.date
					)
					.reduce((total, row) => total + row.amount, 0);
				const label = `${capture.scenario} ${query.date} ${query.flags.join(' ')}`;
				// O `division daily` não expõe a janela, só o gasto de cartão já
				// realizado. É o gasto que prova a janela: qualquer borda errada
				// muda a soma.
				try {
					expectEqual({ spent }, { spent: query.daily.envelope.data.spentCard }, label);
				} catch (failure) {
					differences.push((failure as Error).message);
				}
			}
		}
		expect(differences).toEqual([]);
	});
});
