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
import { categoryConsumption, unbudgetedCategories, type CategoryBudget } from './consumption';
import { budgetText } from './report';

const FIXTURES = join(import.meta.dir, '..', '__fixtures__', 'budget');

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

interface CeilingRow {
	category: string;
	amount: number;
}

interface CategoryData {
	category: string;
	ceiling: number;
	spent: number;
	committed: number;
	remaining: number;
	percent: number | null;
	status: string;
	items?: Array<{ date: string; kind: string; amount: number; source: string; id: string }>;
}

interface Capture {
	cli: { package: string; version: string; commit: string };
	scenario: string;
	month: string;
	asOf: string;
	steps: string[][];
	dump: {
		accounts: AccountRow[];
		transactions: TransactionRow[];
		recurrings: RecurringRow[];
		forecasts: ForecastRow[];
		cards: CardRow[];
		budgetCeilings: CeilingRow[];
	};
	text: string[];
	itemsText: string[];
	data: {
		ceiling: number;
		spent: number;
		committed: number;
		remaining: number;
		percent: number | null;
		status: string;
		categories: CategoryData[];
		unbudgeted: Array<{ category: string; spent: number }>;
		warnings: string[];
	};
}

/**
 * O CLI fala português nas categorias; o SDK é inglês. O mapa existe só para
 * a fixture continuar sendo o texto exato que o CLI gravou.
 */
const CATEGORIES: Record<string, TransactionCategory> = {
	salario: 'salary',
	rendimentos: 'earnings',
	alimentacao: 'food',
	mercado: 'groceries',
	farmacia: 'pharmacy',
	saude: 'health',
	transporte: 'transport',
	moradia: 'housing',
	contas: 'utilities',
	assinaturas: 'subscriptions',
	lazer: 'leisure',
	educacao: 'education',
	investimento: 'investment',
	poupanca: 'savings',
	divida: 'debt',
	impostos: 'taxes',
	outros: 'other',
	transferencia: 'transfer',
	'cartao-credito': 'credit-card'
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

function bandInput(capture: Capture): BandInput {
	const input: CycleInput = {
		month: capture.month,
		asOf: capture.asOf,
		recurrings: capture.dump.recurrings.map(toRecurring),
		forecasts: capture.dump.forecasts.map(toForecast),
		transactions: capture.dump.transactions.map(toTransaction)
	};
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
		basis: 'cash',
		asOf: capture.asOf
	};
}

function ceilings(capture: Capture): CategoryBudget[] {
	return capture.dump.budgetCeilings.map((row) => ({
		category: category(row.category),
		ceiling: row.amount
	}));
}

/** O `budget show` abre com o cabeçalho e fecha com os avisos; o bloco está no meio. */
function block(lines: string[]): string[] {
	return lines.filter(
		(line) =>
			!line.startsWith('month ') &&
			!line.startsWith('asOf ') &&
			!line.startsWith('cycle ') &&
			!line.startsWith('basis ') &&
			!line.startsWith('warning ')
	);
}

/**
 * O texto do CLI usa o nome em português e o SDK devolve o id em inglês; a
 * troca aqui é a mesma que o cliente faz ao formatar. O resto do texto (ordem
 * dos campos, `-` no percentual nulo, arredondamento) tem que bater sem ajuda.
 */
function translate(line: string): string {
	const tokens = line.split(' ');
	return tokens.map((token) => CATEGORIES[token] ?? token).join(' ');
}

const captures: Array<{ file: string; capture: Capture }> = readdirSync(FIXTURES)
	.filter((file) => file.endsWith('.json'))
	.sort()
	.map((file) => ({
		file,
		capture: JSON.parse(readFileSync(join(FIXTURES, file), 'utf8')) as Capture
	}));

describe('o teto reproduz a captura do CLI', () => {
	test('as capturas vêm do CLI 0.4.3 e cobrem os casos mínimos', () => {
		expect(captures.length).toBeGreaterThanOrEqual(5);
		for (const { capture } of captures) {
			expect(capture.cli.package).toBe('financeiro-cli');
			expect(capture.cli.version).toBe('0.4.3');
			expect(capture.cli.commit).toMatch(/^[0-9a-f]{7,}$/);
			expect(capture.dump.cards).toEqual([]);
			expect(capture.dump.forecasts).toEqual([]);
		}
		const scenarios = captures.map(({ capture }) => capture.scenario);
		for (const required of ['over', 'near', 'ok', 'zero-ceiling', 'negative-remaining']) {
			expect(scenarios).toContain(required);
		}
	});

	for (const { file, capture } of captures) {
		test(`${file}: consumo e texto batem com o CLI`, () => {
			const input = bandInput(capture);
			const realized = collectRealized(input);
			const committed = collectCommitted(input);
			const rows = categoryConsumption(ceilings(capture), realized.expenses, committed.commitments);
			const spentLines = unbudgetedCategories(realized.expenses, ceilings(capture));

			const actual = {
				categories: rows,
				// O bloco do CLI tem o total, as categorias e o que ficou sem teto;
				// cabeçalho e avisos ficam de fora porque são do cliente.
				text: budgetText({ categories: rows, unbudgeted: spentLines })
			};
			const wanted = {
				// O CLI ordena as categorias pelo nome em português (`farmacia`,
				// `mercado`, `moradia`), o SDK pelo id em inglês (`groceries`,
				// `housing`, `pharmacy`). A ordem é divergência conhecida e o teste
				// compara o conteúdo, não a ordem do CLI.
				categories: [...capture.data.categories]
					.map((row) => ({
						category: category(row.category),
						ceiling: row.ceiling,
						spent: row.spent,
						committed: row.committed,
						remaining: row.remaining,
						percent: row.percent,
						status: row.status
					}))
					.sort((left, right) => (left.category < right.category ? -1 : 1)),
				text: block(capture.text).map(translate)
			};

			expectEqual(actual.categories, wanted.categories, `${capture.scenario}: consumo`);
			// O texto carrega a ordem; sem reordenar, a comparação é linha a linha.
			expectEqual(
				[...actual.text].sort(),
				[...wanted.text].sort(),
				`${capture.scenario}: texto`
			);
		});
	}

	test('os modos de texto, itens e JSON do CLI são a mesma leitura', () => {
		for (const { capture } of captures) {
			const items = capture.data.categories.flatMap((row) =>
				(row.items ?? []).map(
					(item) => `${item.date} ${item.kind} ${item.amount} ${item.source} ${item.id}`
				)
			);
			expectEqual(
				[...block(capture.itemsText)].map(translate).sort(),
				[...block(capture.text)].map(translate).concat(items).sort(),
				`${capture.scenario}: itens`
			);
		}
	});

	test('o SDK ordena pelo id em inglês; o CLI, pelo nome em português', () => {
		const found = captures.find(({ capture }) => capture.scenario === 'mixed');
		expect(found).toBeDefined();
		if (found === undefined) return;
		const input = bandInput(found.capture);
		const rows = categoryConsumption(
			ceilings(found.capture),
			collectRealized(input).expenses,
			collectCommitted(input).commitments
		);
		expect(rows.map((row) => row.category)).toEqual(['groceries', 'housing', 'pharmacy']);
		// Em português a ordem é outra: `farmacia` < `mercado` < `moradia`.
		expect(found.capture.data.categories.map((row) => row.category)).toEqual([
			'farmacia',
			'mercado',
			'moradia'
		]);
	});

	test('as cinco fixtures da issue têm o status que a issue pede', () => {
		const status = (name: string): string => {
			const found = captures.find(({ capture }) => capture.scenario === name);
			expect(found).toBeDefined();
			return found?.capture.data.status ?? '';
		};
		expect(status('over')).toBe('over');
		expect(status('near')).toBe('near');
		expect(status('ok')).toBe('ok');
		expect(status('zero-ceiling')).toBe('over');
		expect(status('negative-remaining')).toBe('over');
	});
});
