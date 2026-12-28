import { addDays, daysInMonth, monthsBetween, parts, weekday } from '../calendar';
import { isBandCategory } from '../band/basis';
import {
	collectCommitted,
	collectRealized,
	type BandCommitment,
	type BandExpense
} from '../band/collect';
import type { CategoryBudget } from '../budget/consumption';
import { CATEGORIES, type Category } from '../categories/catalog';
import {
	openingIncome,
	resolveCycle,
	salaryCalendar,
	type Cycle,
	type CycleInput
} from '../cycle/resolve';
import {
	amountOnDay,
	occursOnDay,
	type Forecast
} from '../forecast/forecast';
import type { Account } from '../ledger/domain/account';
import { DomainError } from '../ledger/domain/error';
import type { Transaction, TransactionCategory } from '../ledger/domain/transaction';
import { occurrenceDate, type Recurring } from '../recurring/recurring';

/** Base do fechamento. `cash` é o padrão da issue; `all` soma caixa e cartão. */
export type CloseBasis = 'cash' | 'card' | 'all';

/** Janela do documento: mês civil ou ciclo de salário. */
export type CloseCycleKind = 'month' | 'salary';

/** Aviso do fechamento. `month_open` sai quando `asOf` ainda está no mês pedido. */
export type CloseWarning = 'month_open' | 'open_commitments';

/** Estado do fechamento: mês corrente é provisório, mês passado é fechado. */
export type CloseStatus = 'provisional' | 'closed';

export type ClosePlannedSource = 'budget' | 'recurring' | 'forecast' | 'mixed' | 'none';

export type CloseCategoryStatus = 'on' | 'under' | 'over';

export interface CloseMonthInput {
	month: string;
	cycle: CloseCycleKind;
	basis: CloseBasis;
	asOf: string;
	accounts: Account[];
	transactions: Transaction[];
	recurrings: Recurring[];
	forecasts: Forecast[];
	budgets: CategoryBudget[];
	note?: string;
	items?: boolean;
	catalog?: Category[];
}

export interface CloseCategory {
	category: TransactionCategory;
	planned: number;
	actual: number;
	variance: number;
	varianceBps: number | null;
	status: CloseCategoryStatus;
	plannedSource: ClosePlannedSource;
}

export interface CloseSubtotal {
	planned: number;
	actual: number;
}

export interface CloseSubtotals {
	cash: CloseSubtotal;
	card: CloseSubtotal;
	total: CloseSubtotal;
}

export interface CloseTransactionItem {
	id: string;
	date: string;
	amount: number;
	description: string;
	source: 'transaction' | 'recurring' | 'forecast';
	category: TransactionCategory;
}

export interface CloseCommitmentItem {
	id: string;
	date: string;
	amount: number;
	name: string;
	source: 'transaction' | 'recurring' | 'forecast';
	category: TransactionCategory;
}

export interface CloseMonth {
	month: string;
	cycle: { start: string; end: string };
	basis: string;
	status: CloseStatus;
	planned: number;
	actual: number;
	variance: number;
	varianceBps: number | null;
	categories: CloseCategory[];
	subtotals: CloseSubtotals;
	note: string | null;
	openCommitments: number;
	warnings: CloseWarning[];
	transactions?: CloseTransactionItem[];
	commitments?: CloseCommitmentItem[];
}

interface PlannedLine {
	amount: number;
	recurring: boolean;
	forecast: boolean;
}

interface Activity {
	expenses: BandExpense[];
	commitments: BandCommitment[];
}

/**
 * Fechamento mensal da RFC-014. O planejado usa o teto quando a categoria tem
 * orçamento e a base não é `card`; sem teto, soma recorrências e previsões
 * esperadas na janela. O realizado segue a base pedida, e os subtotais de
 * caixa e cartão saem sempre completos.
 *
 * Mês depois de `asOf` lança `invalid_amount`. Mês igual a `asOf` devolve
 * `status: 'provisional'` e aviso `month_open`.
 */
export function closeMonth(input: CloseMonthInput): CloseMonth {
	if (input.asOf.slice(0, 7) < input.month) throw new DomainError('invalid_amount');

	const catalog = input.catalog ?? CATEGORIES;
	const cycle = closeCycle(input);
	const { cash, card } = closeActivity(input, cycle, catalog);
	const budgets = new Map(input.budgets.map((budget) => [budget.category, budget.ceiling]));

	const cashPlan = plannedCash(input, cycle, budgets, catalog);
	const cardPlan = plannedCard(input, cycle, catalog);
	const cashActual = sumActivity(cash.expenses);
	const cardActual = sumActivity(card.expenses);

	const subtotals: CloseSubtotals = {
		cash: {
			planned: sumPlan(cashPlan),
			actual: sumValues(cashActual)
		},
		card: {
			planned: sumPlan(cardPlan),
			actual: sumValues(cardActual)
		},
		total: {
			planned: sumPlan(cashPlan) + sumPlan(cardPlan),
			actual: sumValues(cashActual) + sumValues(cardActual)
		}
	};

	const categories = selectedCategories(
		input.basis,
		budgets,
		cashPlan,
		cardPlan,
		cashActual,
		cardActual
	);

	const planned = categories.reduce((total, row) => total + row.planned, 0);
	const actual = categories.reduce((total, row) => total + row.actual, 0);
	const variance = planned - actual;
	const selected =
		input.basis === 'cash'
			? cash
			: input.basis === 'card'
				? card
				: { expenses: [...cash.expenses, ...card.expenses], commitments: [...cash.commitments, ...card.commitments] };
	const openCommitments = selected.commitments.reduce((total, item) => total + item.amount, 0);
	const warnings: CloseWarning[] = [];
	if (input.asOf.slice(0, 7) === input.month) warnings.push('month_open');
	if (openCommitments > 0) warnings.push('open_commitments');

	const close: CloseMonth = {
		month: input.month,
		cycle: { start: cycle.start, end: cycle.end },
		basis: input.basis,
		status: warnings.includes('month_open') ? 'provisional' : 'closed',
		planned,
		actual,
		variance,
		varianceBps: planned !== 0 ? Math.round((variance * 10000) / planned) : null,
		categories,
		subtotals,
		note: input.note ?? null,
		openCommitments,
		warnings
	};
	if (input.items) {
		close.transactions = sortExpenses(selected.expenses).map((expense) => ({
			id: expense.id,
			date: expense.date,
			amount: expense.amount,
			description: expense.description,
			source: expense.source,
			category: expense.category
		}));
		close.commitments = sortCommitments(selected.commitments).map((item) => ({
			id: item.id,
			date: item.date,
			amount: item.amount,
			name: item.name,
			source: item.source,
			category: item.category
		}));
	}
	return close;
}

/**
 * `month` força o mês civil: `resolveCycle` sem datas de salário abre no dia 1
 * e fecha no último. `salary` usa o calendário que o ciclo já monta.
 */
function closeCycle(input: CloseMonthInput): Cycle {
	if (input.cycle === 'month') {
		return resolveCycle({
			month: input.month,
			asOf: input.asOf,
			income: { amount: 0, source: 'none' },
			salaryDates: []
		});
	}
	const cycleInput: CycleInput = {
		month: input.month,
		asOf: input.asOf,
		recurrings: input.recurrings,
		forecasts: input.forecasts,
		transactions: input.transactions
	};
	return resolveCycle({
		month: input.month,
		asOf: input.asOf,
		income: openingIncome(cycleInput),
		salaryDates: salaryCalendar(cycleInput)
	});
}

function closeActivity(
	input: CloseMonthInput,
	cycle: Cycle,
	catalog: Category[]
): { cash: Activity; card: Activity } {
	const cashBand = {
		accounts: input.accounts,
		transactions: input.transactions,
		recurrings: input.recurrings,
		forecasts: input.forecasts,
		cards: [],
		cycle,
		basis: 'cash' as const,
		asOf: input.asOf,
		catalog
	};
	const cashRealized = collectRealized(cashBand);
	const cashCommitted = collectCommitted(cashBand);
	const cash: Activity = {
		expenses: cashRealized.expenses,
		commitments: cashCommitted.commitments
	};

	const cutoff = input.asOf < cycle.end ? input.asOf : cycle.end;
	const cardExpenses: BandExpense[] = [];
	const cardCommitments: BandCommitment[] = [];

	for (const transaction of input.transactions) {
		if (transaction.type !== 'card-expense') continue;
		if (!isBandCategory(transaction.category, catalog)) continue;
		if (transaction.date < cycle.start || transaction.date > cycle.end) continue;
		if (transaction.date <= cutoff) {
			cardExpenses.push({
				date: transaction.date,
				description: transaction.description,
				amount: transaction.amount,
				category: transaction.category,
				source: 'transaction',
				id: transaction.id
			});
		} else {
			cardCommitments.push({
				date: transaction.date,
				name: transaction.description,
				amount: transaction.amount,
				category: transaction.category,
				source: 'transaction',
				id: transaction.id
			});
		}
	}

	for (const recurring of input.recurrings) {
		if (!recurring.active || recurring.type !== 'expense') continue;
		if (recurring.cardId === undefined) continue;
		if (!isBandCategory(recurring.category, catalog)) continue;
		for (const month of monthsBetween(cycle.start.slice(0, 7), cycle.end.slice(0, 7))) {
			const date = occurrenceDate(recurring, month);
			if (date === null || date < cycle.start || date > cycle.end) continue;
			if (recurring.statusByMonth[month] === 'paid') continue;
			cardCommitments.push({
				date,
				name: recurring.name,
				amount: recurring.expectedAmount,
				category: recurring.category,
				source: 'recurring',
				id: recurring.id
			});
		}
	}

	return {
		cash,
		card: {
			expenses: cardExpenses,
			commitments: cardCommitments
		}
	};
}

/**
 * Planejado do caixa: teto quando existe orçamento para a categoria; nos
 * demais casos, recorrências e previsões de caixa esperadas na janela.
 */
function plannedCash(
	input: CloseMonthInput,
	cycle: Cycle,
	budgets: Map<TransactionCategory, number>,
	catalog: Category[]
): Map<TransactionCategory, PlannedLine> {
	const plan = new Map<TransactionCategory, PlannedLine>();
	for (const [category, ceiling] of budgets) {
		if (!isBandCategory(category, catalog)) continue;
		plan.set(category, { amount: ceiling, recurring: false, forecast: false });
	}
	addRecurringExpected(
		plan,
		input.recurrings,
		cycle,
		catalog,
		(recurring) => recurring.cardId === undefined,
		budgets
	);
	addForecastExpected(plan, input.forecasts, cycle, catalog, budgets);
	return plan;
}

/**
 * Planejado do cartão: a base `card` ignora o orçamento da RFC-008 e usa só
 * recorrências esperadas no cartão.
 */
function plannedCard(
	input: CloseMonthInput,
	cycle: Cycle,
	catalog: Category[]
): Map<TransactionCategory, PlannedLine> {
	const plan = new Map<TransactionCategory, PlannedLine>();
	addRecurringExpected(
		plan,
		input.recurrings,
		cycle,
		catalog,
		(recurring) => recurring.cardId !== undefined,
		new Map()
	);
	return plan;
}

function addRecurringExpected(
	plan: Map<TransactionCategory, PlannedLine>,
	recurrings: Recurring[],
	cycle: Cycle,
	catalog: Category[],
	accept: (recurring: Recurring) => boolean,
	budgets: Map<TransactionCategory, number>
): void {
	for (const recurring of recurrings) {
		if (!recurring.active || recurring.type !== 'expense') continue;
		if (!accept(recurring)) continue;
		if (!isBandCategory(recurring.category, catalog)) continue;
		if (budgets.has(recurring.category)) continue;
		for (const month of monthsBetween(cycle.start.slice(0, 7), cycle.end.slice(0, 7))) {
			const date = occurrenceDate(recurring, month);
			if (date === null || date < cycle.start || date > cycle.end) continue;
			addPlan(plan, recurring.category, recurring.expectedAmount, 'recurring');
		}
	}
}

function addForecastExpected(
	plan: Map<TransactionCategory, PlannedLine>,
	forecasts: Forecast[],
	cycle: Cycle,
	catalog: Category[],
	budgets: Map<TransactionCategory, number>
): void {
	for (const forecast of forecasts) {
		if (forecast.type !== 'expense') continue;
		const category = forecast.category;
		if (category === undefined || !isBandCategory(category, catalog)) continue;
		if (budgets.has(category)) continue;
		for (const date of forecastDatesInCycle(forecast, cycle)) {
			addPlan(plan, category, amountOnDay(forecast, date), 'forecast');
		}
	}
}

function forecastDatesInCycle(forecast: Forecast, cycle: Cycle): string[] {
	if (forecast.frequency === 'daily') {
		const dates: string[] = [];
		for (const date of datesBetween(cycle.start, cycle.end)) {
			if (date < forecast.date) continue;
			if (forecast.endsOn !== undefined && date > forecast.endsOn) continue;
			if (forecast.excludedDates?.includes(date)) continue;
			if (!(forecast.weekdays ?? []).includes(weekday(date))) continue;
			dates.push(date);
		}
		return dates;
	}
	const dates: string[] = [];
	for (const month of monthsBetween(cycle.start.slice(0, 7), cycle.end.slice(0, 7))) {
		const [year, number] = month.split('-').map(Number);
		const day = parts(forecast.date).day;
		if (day > daysInMonth(year, number)) continue;
		const date = `${month}-${String(day).padStart(2, '0')}`;
		if (date < cycle.start || date > cycle.end) continue;
		if (!occursOnDay(forecast, date)) continue;
		dates.push(date);
	}
	return dates;
}

function addPlan(
	plan: Map<TransactionCategory, PlannedLine>,
	category: TransactionCategory,
	amount: number,
	source: 'recurring' | 'forecast'
): void {
	const current = plan.get(category) ?? { amount: 0, recurring: false, forecast: false };
	current.amount += amount;
	if (source === 'recurring') current.recurring = true;
	else current.forecast = true;
	plan.set(category, current);
}

function selectedCategories(
	basis: CloseBasis,
	budgets: Map<TransactionCategory, number>,
	cashPlan: Map<TransactionCategory, PlannedLine>,
	cardPlan: Map<TransactionCategory, PlannedLine>,
	cashActual: Map<TransactionCategory, number>,
	cardActual: Map<TransactionCategory, number>
): CloseCategory[] {
	const categories = new Set<TransactionCategory>();
	if (basis === 'cash') {
		for (const key of cashPlan.keys()) categories.add(key);
		for (const key of cashActual.keys()) categories.add(key);
	} else if (basis === 'card') {
		for (const key of cardPlan.keys()) categories.add(key);
		for (const key of cardActual.keys()) categories.add(key);
	} else {
		for (const key of budgets.keys()) categories.add(key);
		for (const key of cashPlan.keys()) categories.add(key);
		for (const key of cardPlan.keys()) categories.add(key);
		for (const key of cashActual.keys()) categories.add(key);
		for (const key of cardActual.keys()) categories.add(key);
	}

	const rows: CloseCategory[] = [];
	for (const category of categories) {
		let planned = 0;
		let actual = 0;
		if (basis === 'cash') {
			const line = cashPlan.get(category);
			planned = line?.amount ?? 0;
			actual = cashActual.get(category) ?? 0;
		} else if (basis === 'card') {
			const line = cardPlan.get(category);
			planned = line?.amount ?? 0;
			actual = cardActual.get(category) ?? 0;
		} else {
			const ceiling = budgets.get(category);
			if (ceiling !== undefined) {
				planned = ceiling;
			} else {
				planned = (cashPlan.get(category)?.amount ?? 0) + (cardPlan.get(category)?.amount ?? 0);
			}
			actual = (cashActual.get(category) ?? 0) + (cardActual.get(category) ?? 0);
		}
		rows.push(categoryRow(category, planned, actual, plannedSource(basis, category, budgets, cashPlan, cardPlan)));
	}
	return rows.sort((left, right) => compareCategory(left.category, right.category));
}

function plannedSource(
	basis: CloseBasis,
	category: TransactionCategory,
	budgets: Map<TransactionCategory, number>,
	cashPlan: Map<TransactionCategory, PlannedLine>,
	cardPlan: Map<TransactionCategory, PlannedLine>
): ClosePlannedSource {
	if (basis !== 'card' && budgets.has(category)) return 'budget';
	if (basis === 'cash') {
		const line = cashPlan.get(category);
		if (!line) return 'none';
		if (line.recurring && line.forecast) return 'mixed';
		if (line.recurring) return 'recurring';
		if (line.forecast) return 'forecast';
		return 'none';
	}
	if (basis === 'card') {
		const line = cardPlan.get(category);
		if (!line) return 'none';
		return line.recurring || line.forecast ? 'recurring' : 'none';
	}
	const cash = cashPlan.get(category);
	const card = cardPlan.get(category);
	const recurring = Boolean(cash?.recurring) || Boolean(card?.recurring);
	const forecast = Boolean(cash?.forecast);
	if (recurring && forecast) return 'mixed';
	if (recurring) return 'recurring';
	if (forecast) return 'forecast';
	return 'none';
}

function categoryRow(
	category: TransactionCategory,
	planned: number,
	actual: number,
	source: ClosePlannedSource
): CloseCategory {
	const variance = planned - actual;
	return {
		category,
		planned,
		actual,
		variance,
		varianceBps: planned !== 0 ? Math.round((variance * 10000) / planned) : null,
		status: categoryStatus(planned, actual, variance),
		plannedSource: source
	};
}

function categoryStatus(planned: number, actual: number, variance: number): CloseCategoryStatus {
	if (planned === 0) return actual === 0 ? 'on' : 'over';
	const threshold = Math.max(100, Math.round((planned * 5) / 100));
	if (Math.abs(variance) <= threshold) return 'on';
	return variance > 0 ? 'under' : 'over';
}

function sumActivity(expenses: BandExpense[]): Map<TransactionCategory, number> {
	const totals = new Map<TransactionCategory, number>();
	for (const expense of expenses) {
		totals.set(expense.category, (totals.get(expense.category) ?? 0) + expense.amount);
	}
	return totals;
}

function sumPlan(plan: Map<TransactionCategory, PlannedLine>): number {
	let total = 0;
	for (const line of plan.values()) total += line.amount;
	return total;
}

function sumValues(values: Map<TransactionCategory, number>): number {
	let total = 0;
	for (const value of values.values()) total += value;
	return total;
}

function sortExpenses(expenses: BandExpense[]): BandExpense[] {
	return [...expenses].sort(byDateThenId);
}

function sortCommitments(commitments: BandCommitment[]): BandCommitment[] {
	return [...commitments].sort(byDateThenId);
}

function byDateThenId(
	left: { date: string; id: string },
	right: { date: string; id: string }
): number {
	if (left.date < right.date) return -1;
	if (left.date > right.date) return 1;
	if (left.id < right.id) return -1;
	if (left.id > right.id) return 1;
	return 0;
}

function datesBetween(start: string, end: string): string[] {
	const dates: string[] = [];
	if (end < start) return dates;
	let cursor = start;
	while (cursor <= end && dates.length < 4000) {
		dates.push(cursor);
		cursor = addDays(cursor, 1);
	}
	return dates;
}

function compareCategory(left: TransactionCategory, right: TransactionCategory): number {
	if (left < right) return -1;
	if (left > right) return 1;
	return 0;
}
