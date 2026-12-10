import { somarDias } from '../calendar';
import { gerarResumo, type Card } from '../card/card';
import { isSaida } from '../ledger/domain/classify-entry';
import type { Account } from '../ledger/domain/account';
import type { Transaction } from '../ledger/domain/transaction';
import { contaNaProjecao, valorNoDia, type Forecast } from '../forecast/forecast';
import {
	aplicavelNoMes,
	dataDaOcorrencia,
	statusNoMes,
	type Recurring
} from '../recurring/recurring';

export const JANELA_GASTO_DIARIO_PADRAO = 60;
export const HORIZONTE_PROXIMA_ENTRADA_DIAS = 62;

export interface ProjectionEvent {
	name: string;
	amount: number;
	type: 'entrada' | 'saida';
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
	return new Set(accounts.filter((c) => c.active && c.type === 'corrente').map((c) => c.id));
}

export function projetarSaldo(params: {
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
			(t.type === 'entrada' || isSaida(t.type))
	);
	const endDateStr = somarDias(startsOn, horizonDays);
	const invoiceEvents = calcularEventosFatura({ cards, transactions, today: startsOn, endDateStr });
	const realTransactions = transactions.filter(
		(t) => checkingAccounts.has(t.accountId) && (t.type === 'entrada' || isSaida(t.type))
	);

	const history: ProjectedDay[] = [];
	if (retroactiveDays > 0) {
		const windowStart = somarDias(startsOn, -retroactiveDays);
		const windowSum = realTransactions
			.filter((t) => t.date >= windowStart && t.date <= startsOn)
			.reduce((acc, t) => acc + (t.type === 'entrada' ? t.amount : -t.amount), 0);
		let historicalBalance = currentBalance - windowSum;
		for (let i = -retroactiveDays; i < 0; i++) {
			const dateStr = somarDias(startsOn, i);
			const events: ProjectionEvent[] = [];
			for (const t of realTransactions) {
				if (t.date !== dateStr) continue;
				const type = t.type === 'entrada' ? 'entrada' : 'saida';
				events.push({ name: t.description, amount: t.amount, type });
				historicalBalance += type === 'entrada' ? t.amount : -t.amount;
			}
			history.push({ date: dateStr, projectedBalance: historicalBalance, events });
		}
	}

	const result: ProjectedDay[] = [];
	let accumulatedBalance = currentBalance;
	for (let i = 0; i <= horizonDays; i++) {
		const dateStr = somarDias(startsOn, i);
		const monthRef = dateStr.slice(0, 7);
		const events: ProjectionEvent[] = [];

		for (const rec of activeRecurrings) {
			const occurrenceDate = dataDaOcorrencia(rec, monthRef);
			if (!occurrenceDate || !aplicavelNoMes(rec, monthRef)) continue;
			if (statusNoMes(rec, monthRef) !== 'prevista') continue;
			const effectiveDate = occurrenceDate < startsOn ? startsOn : occurrenceDate;
			if (effectiveDate !== dateStr) continue;
			events.push({ name: rec.name, amount: rec.expectedAmount, type: rec.type, simulated: true });
			accumulatedBalance += rec.type === 'entrada' ? rec.expectedAmount : -rec.expectedAmount;
		}

		for (const t of futureOneOffs) {
			if (t.date !== dateStr) continue;
			const type = t.type === 'entrada' ? 'entrada' : 'saida';
			events.push({ name: t.description, amount: t.amount, type });
			accumulatedBalance += type === 'entrada' ? t.amount : -t.amount;
		}

		for (const forecast of forecasts) {
			if (!contaNaProjecao(forecast, dateStr, startsOn)) continue;
			const eventAmount = valorNoDia(forecast, dateStr);
			events.push({
				name: forecast.name,
				amount: eventAmount,
				type: forecast.type,
				simulated: true
			});
			accumulatedBalance += forecast.type === 'entrada' ? eventAmount : -eventAmount;
		}

		for (const ev of invoiceEvents) {
			if (ev.date !== dateStr) continue;
			events.push({ name: ev.name, amount: ev.amount, type: 'saida', simulated: true });
			accumulatedBalance -= ev.amount;
		}

		result.push({ date: dateStr, projectedBalance: accumulatedBalance, events });
	}

	return [...history, ...result];
}

export function calcularEventosFatura(params: {
	cards: Card[];
	transactions: Transaction[];
	today: string;
	endDateStr?: string;
}): InvoiceEvent[] {
	const { cards, transactions, today, endDateStr } = params;
	const transactionsForInvoice = endDateStr
		? transactions.filter((t) => !(t.type === 'pagamento-fatura' && t.date > endDateStr))
		: transactions;
	const events: InvoiceEvent[] = [];
	for (const card of cards.filter((c) => c.active)) {
		for (const invoice of gerarResumo(card, transactionsForInvoice, today).invoices) {
			if (invoice.balance <= 0) continue;
			const effectiveDate = invoice.dueDate < today ? today : invoice.dueDate;
			if (endDateStr && effectiveDate > endDateStr) continue;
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

export function calcularGastoDiarioDisponivel(days: ProjectedDay[], safetyMargin = 0): number[] {
	return days.map((initialDay, k) => {
		const monthRef = initialDay.date.slice(0, 7);
		let lastIndex = k;
		for (let i = k; i < days.length && days[i].date.slice(0, 7) === monthRef; i++) {
			lastIndex = i;
		}
		return smallestConstantRate(days, k, lastIndex, safetyMargin);
	});
}

export function limiteDiarioSustentavel(
	days: ProjectedDay[],
	nextIncomeIndex: number,
	safetyMargin: number
): number {
	if (nextIncomeIndex === 0) {
		return Math.round(days[0].projectedBalance - safetyMargin);
	}
	return smallestConstantRate(days, 0, nextIncomeIndex - 1, safetyMargin);
}

export function calcularDataDoAperto(params: {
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

export function aplicarGastoHipotetico(
	days: ProjectedDay[],
	amount: number,
	startIndex = 0
): ProjectedDay[] {
	return days.map((d, i) =>
		i < startIndex ? d : { ...d, projectedBalance: d.projectedBalance - amount }
	);
}

export function resumirFluxo(days: ProjectedDay[]): { income: number; expense: number } {
	let income = 0;
	let expense = 0;
	for (const day of days) {
		for (const event of day.events) {
			if (event.type === 'entrada') income += event.amount;
			else expense += event.amount;
		}
	}
	return { income, expense };
}

export function limiteGastoDiario(income: number, expense: number, daysInMonth: number): number {
	if (daysInMonth <= 0) return 0;
	return Math.round((income - expense) / daysInMonth);
}

export function proximaEntradaRelevante(days: ProjectedDay[]): NextIncomeEvent | null {
	for (const day of days) {
		const incomeEvent = day.events.find((e) => e.type === 'entrada');
		if (incomeEvent) return { date: day.date, name: incomeEvent.name, amount: incomeEvent.amount };
	}
	return null;
}

export function saldoDisponivelAteData(days: ProjectedDay[], date: string): number {
	const day = days.find((d) => d.date === date);
	if (!day) return 0;
	const totalIncome = day.events
		.filter((e) => e.type === 'entrada')
		.reduce((total, e) => total + e.amount, 0);
	return day.projectedBalance - totalIncome;
}

export function fluxoRealNoDia(params: {
	transactions: Transaction[];
	accounts: Account[];
	date: string;
}): { income: number; expense: number } {
	const checkingAccounts = activeCheckingAccounts(params.accounts);
	let income = 0;
	let expense = 0;
	for (const t of params.transactions) {
		if (t.date !== params.date || !checkingAccounts.has(t.accountId)) continue;
		if (t.type === 'entrada') income += t.amount;
		else if (isSaida(t.type)) expense += t.amount;
	}
	return { income, expense };
}

export function calcularGastoAvulsoMedioDiario(params: {
	transactions: Transaction[];
	accounts: Account[];
	recurrings: Recurring[];
	endsOn: string;
	windowDays: number;
}): number {
	const { transactions, accounts, recurrings, endsOn, windowDays } = params;
	const startsOn = somarDias(endsOn, -windowDays + 1);
	const checkingAccounts = activeCheckingAccounts(accounts);
	const realExpensesTotal = transactions
		.filter(
			(t) =>
				t.type === 'saida' &&
				checkingAccounts.has(t.accountId) &&
				t.date >= startsOn &&
				t.date <= endsOn
		)
		.reduce((acc, t) => acc + t.amount, 0);

	const touchedMonths = new Set<string>();
	for (let date = startsOn; date <= endsOn; date = somarDias(date, 1)) {
		touchedMonths.add(date.slice(0, 7));
	}

	let paidRecurringsTotal = 0;
	for (const rec of recurrings) {
		if (rec.cardId || rec.type !== 'saida' || !checkingAccounts.has(rec.accountId)) continue;
		for (const monthRef of touchedMonths) {
			if (!aplicavelNoMes(rec, monthRef)) continue;
			if (statusNoMes(rec, monthRef) !== 'paga') continue;
			const occurrenceDate = dataDaOcorrencia(rec, monthRef);
			if (!occurrenceDate || occurrenceDate < startsOn || occurrenceDate > endsOn) continue;
			paidRecurringsTotal += rec.expectedAmount;
		}
	}

	return Math.round(Math.max(0, realExpensesTotal - paidRecurringsTotal) / windowDays);
}
