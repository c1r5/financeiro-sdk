import { daysInMonth, parts } from '../calendar';
import { isExcluded, withinWindow } from '../occurrence/window';
import { matchesWeekdays } from '../occurrence/weekday';
import {
	paidAmount,
	validPaidOn,
	withoutEntry,
	type PaymentInput
} from '../occurrence/payment';
import type { TransactionCategory } from '../ledger/domain/transaction';

export type Frequency = 'once' | 'daily' | 'monthly';

export interface Forecast {
	id: string;
	name: string;
	amount: number;
	type: 'income' | 'expense';
	frequency: Frequency;
	weekdays?: number[];
	endsOn?: string;
	statusByDay?: Record<string, 'paid'>;
	paymentsByDay?: Record<string, string>;
	amountsByDay?: Record<string, number>;
	/** Data efetiva do pagamento, `YYYY-MM-DD`. Só existe em dia `paid`. */
	paidOnByDay?: Record<string, string>;
	/** Valor pago, magnitude em centavos. Só existe em dia `paid`, nunca expectativa. */
	paidAmountByDay?: Record<string, number>;
	excludedDates?: string[];
	date: string;
	category?: TransactionCategory;
}

export function amountOnDay(forecast: Forecast, date: string): number {
	if (forecast.frequency !== 'daily') return forecast.amount;
	return forecast.amountsByDay?.[date] ?? forecast.amount;
}

/** Ocorrência de calendário. Dia pago continua na série; dia excluído não. */
export function occursOnDay(forecast: Forecast, date: string): boolean {
	if (forecast.frequency === 'once') return date === forecast.date;
	if (isExcluded(date, forecast.excludedDates)) return false;
	if (forecast.frequency === 'monthly') {
		if (!withinWindow(date, forecast.date, forecast.endsOn)) return false;
		return parts(date).day === parts(forecast.date).day;
	}
	// Diário nunca teve limite superior: `endsOn` é ignorado nesse ramo.
	if (!withinWindow(date, forecast.date, undefined)) return false;
	return matchesWeekdays(date, forecast.weekdays);
}

/**
 * Entra no saldo projetado. Pontual vencida conta em `startsOn`.
 * Diário já pago não entra de novo.
 */
export function countsInProjection(forecast: Forecast, date: string, startsOn: string): boolean {
	if (forecast.frequency === 'once') {
		const effective = forecast.date < startsOn ? startsOn : forecast.date;
		return date === effective;
	}
	if (forecast.frequency === 'daily' && forecast.statusByDay?.[date] === 'paid') return false;
	return occursOnDay(forecast, date);
}

export function statusOnDay(
	forecast: Forecast,
	date: string,
	today: string
): 'paid' | 'scheduled' | 'overdue' | null {
	if (!occursOnDay(forecast, date)) return null;
	if (forecast.frequency === 'daily' && forecast.statusByDay?.[date] === 'paid') return 'paid';
	if (date < today) return 'overdue';
	return 'scheduled';
}

/** Diário fica de fora: não é um valor mensal único. */
export function occursInMonth(forecast: Forecast, monthRef: string): boolean {
	if (forecast.frequency === 'daily') return false;
	if (forecast.frequency === 'monthly') {
		if (monthRef < forecast.date.slice(0, 7)) return false;
		const [year, month] = monthRef.split('-').map(Number);
		const day = parts(forecast.date).day;
		if (day > daysInMonth(year, month)) return false;
		const occurrence = `${monthRef}-${forecast.date.slice(-2)}`;
		if (!withinWindow(occurrence, forecast.date, forecast.endsOn)) return false;
		if (isExcluded(occurrence, forecast.excludedDates)) return false;
		return true;
	}
	return forecast.date.slice(0, 7) === monthRef;
}

export function excludeOccurrence(forecast: Forecast, date: string): Forecast {
	return {
		...forecast,
		excludedDates: [...(forecast.excludedDates ?? []), date]
	};
}

export function setDayAmount(forecast: Forecast, date: string, amount: number): Forecast {
	return {
		...forecast,
		amountsByDay: { ...forecast.amountsByDay, [date]: amount }
	};
}

export function applyToSeries(original: Forecast, edited: Forecast): Forecast {
	const series: Forecast = { ...edited, id: original.id };
	delete series.amountsByDay;
	return series;
}

export function markDayPaid(forecast: Forecast, date: string, payment: PaymentInput): Forecast {
	const paidOn = validPaidOn(payment.paidOn, payment.today, date);
	return {
		...forecast,
		statusByDay: { ...forecast.statusByDay, [date]: 'paid' },
		paymentsByDay: { ...forecast.paymentsByDay, [date]: payment.transactionId },
		paidOnByDay: { ...forecast.paidOnByDay, [date]: paidOn },
		paidAmountByDay: { ...forecast.paidAmountByDay, [date]: paidAmount(payment.amount) }
	};
}

export function revertDay(forecast: Forecast, date: string): Forecast {
	if (
		forecast.statusByDay?.[date] === undefined &&
		forecast.paymentsByDay?.[date] === undefined &&
		forecast.paidOnByDay?.[date] === undefined &&
		forecast.paidAmountByDay?.[date] === undefined
	) {
		return forecast;
	}
	const statusByDay = { ...forecast.statusByDay };
	const paymentsByDay = { ...forecast.paymentsByDay };
	delete statusByDay[date];
	delete paymentsByDay[date];
	const next = { ...forecast, statusByDay, paymentsByDay };
	const paidOn = withoutEntry(forecast.paidOnByDay, date);
	if (paidOn) next.paidOnByDay = paidOn;
	else delete next.paidOnByDay;
	const paidAmount = withoutEntry(forecast.paidAmountByDay, date);
	if (paidAmount) next.paidAmountByDay = paidAmount;
	else delete next.paidAmountByDay;
	return next;
}

export function unlinkForecastPayment(forecasts: Forecast[], transactionId: string): Forecast[] {
	let changed = false;
	const updated = forecasts.map((item) => {
		const days = Object.entries(item.paymentsByDay ?? {})
			.filter(([, id]) => id === transactionId)
			.map(([day]) => day);
		if (days.length === 0) return item;
		changed = true;
		return days.reduce((current, day) => revertDay(current, day), item);
	});
	return changed ? updated : forecasts;
}
