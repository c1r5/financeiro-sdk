import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expectEqual } from '../__fixtures__/expect';
import type { Card } from '../card/card';
import { openingIncome, resolveCycle, salaryCalendar, type CycleInput } from '../cycle/resolve';
import type { Forecast } from '../forecast/forecast';
import type { Account } from '../ledger/domain/account';
import type { Transaction, TransactionCategory } from '../ledger/domain/transaction';
import type { Recurring } from '../recurring/recurring';
import { collectCommitted, collectRealized, type BandCommitment, type BandExpense } from './collect';

const FIXTURES = join(import.meta.dir, '..', '__fixtures__', 'band');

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
	color: string;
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
		basis: 'cash' | 'cash+card';
		lines: string[];
		data: {
			cycle: { start: string; end: string; daysRemaining: number };
			basis: string;
			committed: number;
			spent: number;
			spentCash: number;
			spentCard: number;
			warnings: string[];
			commitments: Array<{
				date: string;
				name: string;
				amount: number;
				category: string;
				source: string;
				id: string;
			}>;
			expenses: Array<{
				date: string;
				description: string;
				amount: number;
				category: string;
				source: string;
				id: string;
			}>;
		};
	}>;
}

/**
 * O CLI fala português nas categorias; o SDK é inglês. O mapa existe só para
 * a fixture continuar sendo o texto exato que o CLI gravou.
 */
const CATEGORIES: Record<string, TransactionCategory> = {
	salario: 'salary',
	moradia: 'housing',
	farmacia: 'pharmacy',
	contas: 'utilities',
	mercado: 'groceries',
	alimentacao: 'food',
	assinaturas: 'subscriptions',
	'cartao-credito': 'credit-card',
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
		color: row.color,
		active: row.active === 1,
		createdAt: row.createdAt
	};
}

function cycleInput(capture: Capture, month: string, date: string): CycleInput {
	return {
		month,
		asOf: date,
		recurrings: capture.dump.recurrings.map(toRecurring),
		forecasts: capture.dump.forecasts.map(toForecast),
		transactions: capture.dump.transactions.map(toTransaction)
	};
}

function bandInput(capture: Capture, index: number) {
	const query = capture.queries[index];
	const input = cycleInput(capture, query.month, query.date);
	const cycle = resolveCycle({
		...input,
		income: openingIncome(input),
		salaryDates: salaryCalendar(input)
	});
	return {
		accounts: capture.dump.accounts.map(toAccount),
		transactions: capture.dump.transactions.map(toTransaction),
		recurrings: capture.dump.recurrings.map(toRecurring),
		forecasts: capture.dump.forecasts.map(toForecast),
		cards: capture.dump.cards.map(toCard),
		cycle,
		basis: query.basis,
		asOf: query.date
	};
}

function expectedExpense(item: Capture['queries'][number]['data']['expenses'][number]): BandExpense {
	return {
		date: item.date,
		description: item.description,
		amount: item.amount,
		category: category(item.category),
		source: item.source as BandExpense['source'],
		id: item.id
	};
}

function expectedCommitment(
	item: Capture['queries'][number]['data']['commitments'][number]
): BandCommitment {
	return {
		date: item.date,
		name: item.name,
		amount: item.amount,
		category: category(item.category),
		source: item.source as BandCommitment['source'],
		id: item.id
	};
}

const captures: Array<{ file: string; capture: Capture }> = readdirSync(FIXTURES)
	.filter((file) => file.endsWith('.json'))
	.sort()
	.map((file) => ({
		file,
		capture: JSON.parse(readFileSync(join(FIXTURES, file), 'utf8')) as Capture
	}));

describe('a faixa reproduz a saída capturada do CLI', () => {
	test('as capturas vêm do CLI 0.4.3 e cobrem os casos mínimos', () => {
		expect(captures.length).toBeGreaterThanOrEqual(6);
		for (const { capture } of captures) {
			expect(capture.cli.package).toBe('financeiro-cli');
			expect(capture.cli.version).toBe('0.4.3');
			expect(capture.cli.commit).toMatch(/^[0-9a-f]{7,}$/);
		}
		const scenarios = captures.map(({ capture }) => capture.scenario);
		for (const required of [
			'four-cases',
			'card-basis',
			'half-invoice',
			'transfer',
			'forecast-value',
			'missing-payment'
		]) {
			expect(scenarios).toContain(required);
		}
	});

	for (const { file, capture } of captures) {
		test(`${file}: realizado, comprometido e itens batem com o CLI`, () => {
			const differences: string[] = [];
			for (const [index, query] of capture.queries.entries()) {
				const input = bandInput(capture, index);
				const realized = collectRealized(input);
				const committed = collectCommitted(input);
				const label = `${capture.scenario} ${query.date} ${query.basis}`;
				// `cash` reporta o realizado em `spentCash`; `cash+card` em `spent`.
				const expectedTotal = query.basis === 'cash' ? query.data.spentCash : query.data.spent;
				const actual = {
					total: realized.total,
					missingPayment: realized.missingPayment,
					expenses: realized.expenses,
					committed: committed.total,
					commitments: committed.commitments
				};
				const wanted = {
					total: expectedTotal,
					missingPayment: query.data.warnings.includes('missing_payment'),
					expenses: query.data.expenses.map(expectedExpense),
					committed: query.data.committed,
					commitments: query.data.commitments.map(expectedCommitment)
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

	test('os quatro casos convivem no mesmo cenário e cada um entra no lugar certo', () => {
		const capture = captures.find(({ capture }) => capture.scenario === 'four-cases')?.capture;
		expect(capture).toBeDefined();
		if (capture === undefined) return;
		const input = bandInput(capture, 0);
		const realized = collectRealized(input);
		const committed = collectCommitted(input);
		const ids = (items: Array<{ id: string }>): string[] => items.map((item) => item.id);
		// Recorrência paga vinculada entra uma vez, pelo lançamento real.
		expect(ids(realized.expenses).filter((id) => id === 'txn_9')).toEqual(['txn_9']);
		expect(realized.expenses.some((item) => item.id === 'rec_1')).toBe(false);
		// Recorrência pendente, previsão pendente e fatura aberta ficam no comprometido.
		expect(committed.commitments.some((item) => item.id === 'rec_2')).toBe(true);
		expect(committed.commitments.some((item) => item.id === 'fc_1')).toBe(true);
		expect(
			committed.commitments.some((item) => item.name === 'Open invoice' || item.id === 'txn_12')
		).toBe(true);
		// Transferência entre correntes não entra em nenhuma das duas listas.
		const all = [...realized.expenses, ...committed.commitments];
		expect(all.some((item) => item.category === 'transfer')).toBe(false);
		// Fatura paga não aparece em lugar nenhum.
		expect(
			capture.dump.transactions
				.filter((row) => row.type === 'invoice-payment')
				.some((row) => all.some((item) => item.id === row.id))
		).toBe(false);
	});
});
