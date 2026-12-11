import { addDays, advanceMonth, monthsBetween, previousMonth } from '../calendar';
import { invoiceDueInMonth } from '../card/competence';
import type { Card } from '../card/card';
import { isExpense } from '../ledger/domain/classify-entry';
import type { Account } from '../ledger/domain/account';
import type { Transaction } from '../ledger/domain/transaction';
import { countsInProjection, amountOnDay, type Forecast } from '../forecast/forecast';
import { withinWindow } from '../occurrence/window';
import { occurrenceDate } from '../recurring/occurrence';
import { statusInMonth, type Recurring } from '../recurring/recurring';

export const DEFAULT_DAILY_WINDOW = 60;
export const NEXT_INCOME_HORIZON_DAYS = 62;

export interface ProjectionEvent {
	name: string;
	amount: number;
	type: 'income' | 'expense';
	simulated?: boolean;
}

export interface ProjectedDay {
	date: string;
	projectedBalance: number;
	events: ProjectionEvent[];
}

export interface NextIncomeEvent {
	date: string;
	name: string;
	amount: number;
}

export interface CrunchDate {
	date: string | null;
	comfortableDays: number | null;
	dailyReductionNeeded: number;
}

export interface InvoiceEvent {
	date: string;
	name: string;
	amount: number;
	cardId: string;
	invoiceReference: string;
}

function smallestConstantRate(
	days: ProjectedDay[],
	start: number,
	end: number,
	safetyMargin: number
): number {
	let minimum = Infinity;
	for (let i = start; i <= end; i++) {
		const rate = (days[i].projectedBalance - safetyMargin) / (i - start + 1);
		if (rate < minimum) minimum = rate;
	}
	return Math.round(minimum);
}

function activeCheckingAccounts(accounts: Account[]): Set<string> {
	return new Set(accounts.filter((c) => c.active && c.type === 'checking').map((c) => c.id));
}

export function projectBalance(params: {
	currentBalance: number;
	transactions: Transaction[];
	accounts: Account[];
	startsOn: string;
	horizonDays: number;
	recurrings?: Recurring[];
	cards?: Card[];
	forecasts?: Forecast[];
	retroactiveDays?: number;
}): ProjectedDay[] {
	const {
		currentBalance,
		transactions,
		accounts,
		startsOn,
		horizonDays,
		recurrings = [],
		cards = [],
		forecasts = [],
		retroactiveDays = 0
	} = params;

	const checkingAccounts = activeCheckingAccounts(accounts);
	const activeRecurrings = recurrings.filter(
		(r) => r.active && !r.cardId && checkingAccounts.has(r.accountId)
	);
	const futureOneOffs = transactions.filter(
		(t) =>
			t.date > startsOn &&
			checkingAccounts.has(t.accountId) &&
			(t.type === 'income' || isExpense(t.type))
	);
	const endDateStr = addDays(startsOn, horizonDays);
	const cardInvoiceEvents = invoiceEvents({ cards, transactions, today: startsOn, endDateStr });
	const realTransactions = transactions.filter(
		(t) => checkingAccounts.has(t.accountId) && (t.type === 'income' || isExpense(t.type))
	);

	const history: ProjectedDay[] = [];
	if (retroactiveDays > 0) {
		const windowStart = addDays(startsOn, -retroactiveDays);
		const windowSum = realTransactions
			.filter((t) => withinWindow(t.date, windowStart, startsOn))
			.reduce((acc, t) => acc + (t.type === 'income' ? t.amount : -t.amount), 0);
		let historicalBalance = currentBalance - windowSum;
		for (let i = -retroactiveDays; i < 0; i++) {
			const dateStr = addDays(startsOn, i);
			const events: ProjectionEvent[] = [];
			for (const t of realTransactions) {
				if (t.date !== dateStr) continue;
				const type = t.type === 'income' ? 'income' : 'expense';
				events.push({ name: t.description, amount: t.amount, type });
				historicalBalance += type === 'income' ? t.amount : -t.amount;
			}
			history.push({ date: dateStr, projectedBalance: historicalBalance, events });
		}
	}

	const result: ProjectedDay[] = [];
	let accumulatedBalance = currentBalance;
	for (let i = 0; i <= horizonDays; i++) {
		const dateStr = addDays(startsOn, i);
		const monthRef = dateStr.slice(0, 7);
		const events: ProjectionEvent[] = [];

		for (const rec of activeRecurrings) {
			const recurringDate = occurrenceDate(rec, monthRef);
			if (!recurringDate) continue;
			if (statusInMonth(rec, monthRef) !== 'scheduled') continue;
			const effectiveDate = recurringDate < startsOn ? startsOn : recurringDate;
			if (effectiveDate !== dateStr) continue;
			events.push({ name: rec.name, amount: rec.expectedAmount, type: rec.type, simulated: true });
			accumulatedBalance += rec.type === 'income' ? rec.expectedAmount : -rec.expectedAmount;
		}

		for (const t of futureOneOffs) {
			if (t.date !== dateStr) continue;
			const type = t.type === 'income' ? 'income' : 'expense';
			events.push({ name: t.description, amount: t.amount, type });
			accumulatedBalance += type === 'income' ? t.amount : -t.amount;
		}

		for (const forecast of forecasts) {
			if (!countsInProjection(forecast, dateStr, startsOn)) continue;
			const eventAmount = amountOnDay(forecast, dateStr);
			events.push({
				name: forecast.name,
				amount: eventAmount,
				type: forecast.type,
				simulated: true
			});
			accumulatedBalance += forecast.type === 'income' ? eventAmount : -eventAmount;
		}

		for (const ev of cardInvoiceEvents) {
			if (ev.date !== dateStr) continue;
			events.push({ name: ev.name, amount: ev.amount, type: 'expense', simulated: true });
			accumulatedBalance -= ev.amount;
		}

		result.push({ date: dateStr, projectedBalance: accumulatedBalance, events });
	}

	return [...history, ...result];
}

export function invoiceEvents(params: {
	cards: Card[];
	transactions: Transaction[];
	today: string;
	endDateStr?: string;
}): InvoiceEvent[] {
	const { cards, transactions, today, endDateStr } = params;
	const transactionsForInvoice = endDateStr
		? transactions.filter((t) => !(t.type === 'invoice-payment' && t.date > endDateStr))
		: transactions;
	const events: InvoiceEvent[] = [];
	const months = dueMonths(transactionsForInvoice, today, endDateStr);
	for (const card of cards.filter((c) => c.active)) {
		for (const month of months) {
			const invoice = invoiceDueInMonth(card, transactionsForInvoice, month, today);
			if (!invoice || invoice.balance <= 0) continue;
			const effectiveDate = invoice.dueDate < today ? today : invoice.dueDate;
			if (endDateStr && !withinWindow(effectiveDate, today, endDateStr)) continue;
			events.push({
				date: effectiveDate,
				name: `Fatura ${card.name}`,
				amount: invoice.balance,
				cardId: card.id,
				invoiceReference: invoice.reference
			});
		}
	}
	return events;
}

/** Meses em que `invoiceDueInMonth` pode achar vencimento, a partir das datas e referências. */
function dueMonths(
	transactions: Transaction[],
	today: string,
	endDateStr: string | undefined
): string[] {
	const months = new Set<string>([today.slice(0, 7)]);
	if (endDateStr) months.add(endDateStr.slice(0, 7));
	for (const transaction of transactions) {
		months.add(transaction.date.slice(0, 7));
		const reference = transaction.invoiceReference;
		if (!reference) continue;
		months.add(reference);
		months.add(previousMonth(reference));
		months.add(advanceMonth(reference, 1));
	}
	const ordered = [...months].sort();
	return monthsBetween(ordered[0], ordered[ordered.length - 1]);
}

export function dailySpendAvailable(days: ProjectedDay[], safetyMargin = 0): number[] {
	return days.map((initialDay, k) => {
		const monthRef = initialDay.date.slice(0, 7);
		let lastIndex = k;
		for (let i = k; i < days.length && days[i].date.slice(0, 7) === monthRef; i++) {
			lastIndex = i;
		}
		return smallestConstantRate(days, k, lastIndex, safetyMargin);
	});
}

export function sustainableDailyLimit(
	days: ProjectedDay[],
	nextIncomeIndex: number,
	safetyMargin: number
): number {
	if (nextIncomeIndex === 0) {
		return Math.round(days[0].projectedBalance - safetyMargin);
	}
	return smallestConstantRate(days, 0, nextIncomeIndex - 1, safetyMargin);
}

export function crunchDate(params: {
	days: ProjectedDay[];
	nextIncomeIndex: number;
	currentPace: number;
	dailyLimit: number;
	safetyMargin: number;
}): CrunchDate {
	const { days, nextIncomeIndex, currentPace, dailyLimit, safetyMargin } = params;
	const dailyReductionNeeded = Math.min(currentPace, Math.max(0, currentPace - dailyLimit));
	if (currentPace <= dailyLimit) {
		return { date: null, comfortableDays: null, dailyReductionNeeded: 0 };
	}
	for (let i = 0; i < nextIncomeIndex; i++) {
		const simulatedBalance = days[i].projectedBalance - currentPace * (i + 1);
		if (simulatedBalance < safetyMargin) {
			return { date: days[i].date, comfortableDays: i, dailyReductionNeeded };
		}
	}
	return { date: null, comfortableDays: null, dailyReductionNeeded };
}

export function applyHypotheticalSpend(
	days: ProjectedDay[],
	amount: number,
	startIndex = 0
): ProjectedDay[] {
	return days.map((d, i) =>
		i < startIndex ? d : { ...d, projectedBalance: d.projectedBalance - amount }
	);
}

export function summarizeFlow(days: ProjectedDay[]): { income: number; expense: number } {
	let income = 0;
	let expense = 0;
	for (const day of days) {
		for (const event of day.events) {
			if (event.type === 'income') income += event.amount;
			else expense += event.amount;
		}
	}
	return { income, expense };
}

export function dailySpendLimit(income: number, expense: number, daysInMonth: number): number {
	if (daysInMonth <= 0) return 0;
	return Math.round((income - expense) / daysInMonth);
}

export function nextRelevantIncome(days: ProjectedDay[]): NextIncomeEvent | null {
	for (const day of days) {
		const incomeEvent = day.events.find((e) => e.type === 'income');
		if (incomeEvent) return { date: day.date, name: incomeEvent.name, amount: incomeEvent.amount };
	}
	return null;
}

export function availableBalanceUntil(days: ProjectedDay[], date: string): number {
	const day = days.find((d) => d.date === date);
	if (!day) return 0;
	const totalIncome = day.events
		.filter((e) => e.type === 'income')
		.reduce((total, e) => total + e.amount, 0);
	return day.projectedBalance - totalIncome;
}

export function realFlowOnDay(params: {
	transactions: Transaction[];
	accounts: Account[];
	date: string;
}): { income: number; expense: number } {
	const checkingAccounts = activeCheckingAccounts(params.accounts);
	let income = 0;
	let expense = 0;
	for (const t of params.transactions) {
		if (t.date !== params.date || !checkingAccounts.has(t.accountId)) continue;
		if (t.type === 'income') income += t.amount;
		else if (isExpense(t.type)) expense += t.amount;
	}
	return { income, expense };
}

export function averageDailyOneOffSpend(params: {
	transactions: Transaction[];
	accounts: Account[];
	recurrings: Recurring[];
	endsOn: string;
	windowDays: number;
}): number {
	const { transactions, accounts, recurrings, endsOn, windowDays } = params;
	const startsOn = addDays(endsOn, -windowDays + 1);
	const checkingAccounts = activeCheckingAccounts(accounts);
	const realExpensesTotal = transactions
		.filter(
			(t) =>
				t.type === 'expense' &&
				checkingAccounts.has(t.accountId) &&
				withinWindow(t.date, startsOn, endsOn)
		)
		.reduce((acc, t) => acc + t.amount, 0);

	const touchedMonths = new Set<string>();
	for (let date = startsOn; date <= endsOn; date = addDays(date, 1)) {
		touchedMonths.add(date.slice(0, 7));
	}

	let paidRecurringsTotal = 0;
	for (const rec of recurrings) {
		if (rec.cardId || rec.type !== 'expense' || !checkingAccounts.has(rec.accountId)) continue;
		for (const monthRef of touchedMonths) {
			const recurringDate = occurrenceDate(rec, monthRef);
			if (!recurringDate) continue;
			if (statusInMonth(rec, monthRef) !== 'paid') continue;
			if (!withinWindow(recurringDate, startsOn, endsOn)) continue;
			paidRecurringsTotal += rec.expectedAmount;
		}
	}

	return Math.round(Math.max(0, realExpensesTotal - paidRecurringsTotal) / windowDays);
}
