import { addDays, daysInMonth, monthsBetween, parts, weekday } from '../calendar';
import type { Card } from '../card/card';
import { CATEGORIES, type Category } from '../categories/catalog';
import { cardWindow, salaryDatesInMonth, type Cycle } from '../cycle/resolve';
import type { Forecast } from '../forecast/forecast';
import type { Account } from '../ledger/domain/account';
import type { Transaction, TransactionCategory } from '../ledger/domain/transaction';
import { appliesInMonth, occurrenceDate, type Recurring } from '../recurring/recurring';
import { isBandCategory, type SpendingBasis } from './basis';

export type BandItemSource = 'transaction' | 'recurring' | 'forecast';

export interface BandExpense {
	date: string;
	description: string;
	amount: number;
	category: TransactionCategory;
	source: BandItemSource;
	id: string;
}

export interface BandCommitment {
	date: string;
	name: string;
	amount: number;
	category: TransactionCategory;
	source: BandItemSource;
	id: string;
}

/**
 * Tudo o que a faixa lê. `accounts` e `cards` entram porque o mesmo input
 * alimenta o resto do ciclo (dívida, reserva e fatura); a faixa em si só olha
 * lançamentos, recorrências, previsões e a janela do cartão.
 */
export interface BandInput {
	accounts: Account[];
	transactions: Transaction[];
	recurrings: Recurring[];
	forecasts: Forecast[];
	cards: Card[];
	cycle: Cycle;
	basis: SpendingBasis;
	asOf: string;
	catalog?: Category[];
}

/**
 * Gasto já realizado dentro do ciclo, na base pedida. `cash` conta só o que
 * saiu da conta; `cash+card` soma a compra do cartão pela competência do ciclo,
 * nunca pelo pagamento da fatura. `missingPayment` marca a recorrência dada
 * como paga sem o lançamento vinculado: o valor esperado entra no realizado.
 */
export function collectRealized(input: BandInput): {
	total: number;
	expenses: BandExpense[];
	missingPayment: boolean;
} {
	const collected = collect(input);
	return {
		total: collected.realized,
		expenses: collected.expenses,
		missingPayment: collected.missingPayment
	};
}

/**
 * O que ainda vai sair dentro do ciclo: recorrência e previsão pendentes,
 * lançamento futuro e compra de cartão depois da data de corte. O pagamento de
 * fatura não entra em nenhuma das duas listas.
 */
export function collectCommitted(input: BandInput): {
	total: number;
	commitments: BandCommitment[];
} {
	const collected = collect(input);
	return {
		total: collected.commitments.reduce((total, item) => total + item.amount, 0),
		commitments: collected.commitments
	};
}

interface Collected {
	realized: number;
	expenses: BandExpense[];
	commitments: BandCommitment[];
	missingPayment: boolean;
}

interface PaymentLink {
	name: string;
	category: TransactionCategory;
	source: 'recurring' | 'forecast';
	id: string;
}

function collect(input: BandInput): Collected {
	const catalog = input.catalog ?? CATEGORIES;
	const start = input.cycle.start;
	const end = input.cycle.end;
	const result: Collected = {
		realized: 0,
		expenses: [],
		commitments: [],
		missingPayment: false
	};
	// Um lançamento vinculado a recorrência ou previsão paga sai do gasto
	// genérico e volta pelo valor real, uma vez só.
	const linked = new Set<string>();
	const months = monthsBetween(start.slice(0, 7), end.slice(0, 7));
	const cutoff = input.asOf < end ? input.asOf : end;
	const futureStart = addDays(input.asOf, 1) > start ? addDays(input.asOf, 1) : start;

	for (const recurring of input.recurrings) {
		if (!recurring.active || recurring.type !== 'expense') continue;
		if (recurring.cardId !== undefined) continue;
		if (!isBandCategory(recurring.category, catalog)) continue;
		for (const month of months) {
			const date = recurringDate(recurring, month);
			if (date === null || date < start || date > end) continue;
			if (recurring.statusByMonth[month] !== 'paid') {
				result.commitments.push({
					date,
					name: recurring.name,
					amount: recurring.expectedAmount,
					category: recurring.category,
					source: 'recurring',
					id: recurring.id
				});
				continue;
			}
			const paymentId = recurring.paymentsByMonth?.[month];
			const payment = paymentId === undefined ? undefined : findPayment(input, paymentId);
			if (payment === undefined) {
				result.realized += recurring.expectedAmount;
				result.missingPayment = true;
				result.expenses.push({
					date,
					description: recurring.name,
					amount: recurring.expectedAmount,
					category: recurring.category,
					source: 'recurring',
					id: recurring.id
				});
				continue;
			}
			applyPaidPayment(input, payment, start, end, {
				name: recurring.name,
				category: recurring.category,
				source: 'recurring',
				id: recurring.id
			}, result, linked);
		}
	}

	for (const forecast of input.forecasts) {
		if (forecast.type !== 'expense') continue;
		const category = forecast.category;
		if (category === undefined || !isBandCategory(category, catalog)) continue;
		if (forecast.frequency === 'daily') {
			// Série diária nunca vira comprometido: só conta o dia já pago.
			for (const date of datesBetween(start, end)) {
				if (!occursOn(forecast, date)) continue;
				if (forecast.statusByDay?.[date] !== 'paid') continue;
				addForecastPaid(input, forecast, date, category, start, end, result, linked);
			}
			continue;
		}
		for (const month of months) {
			const date = forecastMonthDate(forecast, month);
			if (date === null || date < start || date > end) continue;
			if (forecast.statusByDay?.[date] === 'paid') {
				addForecastPaid(input, forecast, date, category, start, end, result, linked);
				continue;
			}
			result.commitments.push({
				date,
				name: forecast.name,
				amount: forecast.amount,
				category,
				source: 'forecast',
				id: forecast.id
			});
		}
	}

	for (const transaction of input.transactions) {
		if (transaction.type !== 'expense') continue;
		if (linked.has(transaction.id)) continue;
		if (!isBandCategory(transaction.category, catalog)) continue;
		if (transaction.date >= start && transaction.date <= cutoff) {
			result.realized += transaction.amount;
			result.expenses.push({
				date: transaction.date,
				description: transaction.description,
				amount: transaction.amount,
				category: transaction.category,
				source: 'transaction',
				id: transaction.id
			});
			continue;
		}
		if (transaction.date >= futureStart && transaction.date <= end) {
			result.commitments.push({
				date: transaction.date,
				name: transaction.description,
				amount: transaction.amount,
				category: transaction.category,
				source: 'transaction',
				id: transaction.id
			});
		}
	}

	if (input.basis === 'cash+card' && input.asOf >= start) {
		collectCard(input, start, end, futureStart, result);
	}

	result.commitments.sort(byDateThenId);
	result.expenses.sort(byDateThenId);
	return result;
}

/**
 * Compra no cartão entra na faixa pela competência do ciclo, nunca pelo
 * pagamento da fatura. A janela é a mesma de `cardWindow`, para a faixa e o
 * teto contarem a mesma compra do mesmo jeito. O valor base da fatura é
 * `card-expense` de categoria de cartão e fica fora.
 */
function collectCard(
	input: BandInput,
	start: string,
	end: string,
	futureStart: string,
	result: Collected
): void {
	const month = start.slice(0, 7);
	const window = cardWindow({
		cycle: input.cycle,
		salaryDates: salaryDatesInMonth(input, month),
		month
	});
	for (const transaction of input.transactions) {
		if (transaction.type !== 'card-expense') continue;
		if (transaction.category === 'credit-card') continue;
		if (transaction.date < window.start || transaction.date > window.end) continue;
		if (transaction.date <= input.asOf) {
			result.realized += transaction.amount;
			result.expenses.push({
				date: transaction.date,
				description: transaction.description,
				amount: transaction.amount,
				category: transaction.category,
				source: 'transaction',
				id: transaction.id
			});
			continue;
		}
		if (transaction.date >= futureStart) {
			result.commitments.push({
				date: transaction.date,
				name: transaction.description,
				amount: transaction.amount,
				category: transaction.category,
				source: 'transaction',
				id: transaction.id
			});
		}
	}
}

/**
 * Previsão paga volta pelo valor real do dia: o lançamento vinculado, se
 * houver, senão o valor daquele dia. Diferente da recorrência, previsão paga
 * sem vínculo não é dado faltando.
 */
function addForecastPaid(
	input: BandInput,
	forecast: Forecast,
	date: string,
	category: TransactionCategory,
	start: string,
	end: string,
	result: Collected,
	linked: Set<string>
): void {
	const paymentId = forecast.paymentsByDay?.[date];
	const payment = paymentId === undefined ? undefined : findPayment(input, paymentId);
	if (payment !== undefined) {
		applyPaidPayment(input, payment, start, end, {
			name: forecast.name,
			category,
			source: 'forecast',
			id: forecast.id
		}, result, linked);
		return;
	}
	const amount = forecast.amountsByDay?.[date] ?? forecast.amount;
	result.realized += amount;
	result.expenses.push({
		date,
		description: forecast.name,
		amount,
		category,
		source: 'forecast',
		id: forecast.id
	});
}

/**
 * Recorrência ou previsão paga entra pelo lançamento real e o marca como
 * vinculado, para o gasto genérico não contar a mesma linha de novo. Pagamento
 * fora da janela não entra; futuro vira comprometido com o nome do item pago.
 */
function applyPaidPayment(
	input: BandInput,
	payment: Transaction,
	start: string,
	end: string,
	fallback: PaymentLink,
	result: Collected,
	linked: Set<string>
): void {
	linked.add(payment.id);
	if (payment.type !== 'expense') return;
	if (payment.date < start || payment.date > end) return;
	if (payment.date <= input.asOf) {
		result.realized += payment.amount;
		result.expenses.push({
			date: payment.date,
			description: payment.description,
			amount: payment.amount,
			category: payment.category,
			source: 'transaction',
			id: payment.id
		});
		return;
	}
	result.commitments.push({
		date: payment.date,
		name: fallback.name,
		amount: payment.amount,
		category: fallback.category,
		source: fallback.source,
		id: fallback.id
	});
}

function findPayment(input: BandInput, id: string): Transaction | undefined {
	return input.transactions.find((transaction) => transaction.id === id);
}

/** Ocorrência da recorrência no mês, respeitando início e fim, como no CLI. */
function recurringDate(recurring: Recurring, month: string): string | null {
	if (!appliesInMonth(recurring, month)) return null;
	return occurrenceDate(recurring, month);
}

/**
 * Ocorrência mensal ou pontual da previsão no mês. `occursInMonth` responde a
 * mesma pergunta, mas sem a data; a janela da faixa precisa dela.
 */
function forecastMonthDate(forecast: Forecast, month: string): string | null {
	if (forecast.frequency === 'once') {
		return forecast.date.slice(0, 7) === month ? forecast.date : null;
	}
	if (forecast.frequency !== 'monthly') return null;
	const [year, number] = month.split('-').map(Number);
	const day = parts(forecast.date).day;
	if (day > daysInMonth(year, number)) return null;
	const date = `${month}-${String(day).padStart(2, '0')}`;
	if (date < forecast.date) return null;
	if (forecast.endsOn !== undefined && date > forecast.endsOn) return null;
	if (forecast.excludedDates?.includes(date)) return null;
	return date;
}

/**
 * Dia da série diária. Só os dias da semana da série contam; o fim e as datas
 * excluídas cortam. `occursOnDay` responde a mesma pergunta por outro caminho,
 * mas aqui a faixa precisa também do corte de `endsOn` explícito.
 */
function occursOn(forecast: Forecast, date: string): boolean {
	if (date < forecast.date) return false;
	if (forecast.endsOn !== undefined && date > forecast.endsOn) return false;
	if (forecast.excludedDates?.includes(date)) return false;
	return (forecast.weekdays ?? []).includes(weekday(date));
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

function byDateThenId(left: { date: string; id: string }, right: { date: string; id: string }): number {
	if (left.date < right.date) return -1;
	if (left.date > right.date) return 1;
	if (left.id < right.id) return -1;
	if (left.id > right.id) return 1;
	return 0;
}
