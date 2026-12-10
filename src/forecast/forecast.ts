import { diaDaSemana, diasNoMes, partes } from '../calendar';
import type { TransactionCategory } from '../ledger/domain/transaction';

export type Frequency = 'pontual' | 'diario' | 'mensal';

export interface Forecast {
	id: string;
	name: string;
	amount: number;
	type: 'entrada' | 'saida';
	frequency: Frequency;
	weekdays?: number[];
	endsOn?: string;
	statusByDay?: Record<string, 'paga'>;
	paymentsByDay?: Record<string, string>;
	amountsByDay?: Record<string, number>;
	excludedDates?: string[];
	date: string;
	category?: TransactionCategory;
}

export function rotuloDiasSemana(diasSemana: number[]): string {
	const set = new Set(diasSemana);
	if ([0, 1, 2, 3, 4, 5, 6].every((d) => set.has(d))) return 'Semanal';
	if ([1, 2, 3, 4, 5].every((d) => set.has(d)) && !set.has(0) && !set.has(6)) return 'Dias Úteis';
	return 'Diário';
}

export function valorNoDia(forecast: Forecast, date: string): number {
	if (forecast.frequency !== 'diario') return forecast.amount;
	return forecast.amountsByDay?.[date] ?? forecast.amount;
}

/** Ocorrência de calendário. Dia pago continua na série; dia excluído não. */
export function ocorreNoDia(forecast: Forecast, date: string): boolean {
	if (forecast.frequency === 'pontual') return date === forecast.date;
	if (forecast.excludedDates?.includes(date)) return false;
	if (forecast.frequency === 'mensal') {
		if (date < forecast.date) return false;
		if (forecast.endsOn && date > forecast.endsOn) return false;
		return partes(date).day === partes(forecast.date).day;
	}
	if (date < forecast.date) return false;
	return (forecast.weekdays ?? []).includes(diaDaSemana(date));
}

/**
 * Entra no saldo projetado. Pontual vencida conta em `startsOn`.
 * Diário já pago não entra de novo.
 */
export function contaNaProjecao(forecast: Forecast, date: string, startsOn: string): boolean {
	if (forecast.frequency === 'pontual') {
		const effective = forecast.date < startsOn ? startsOn : forecast.date;
		return date === effective;
	}
	if (forecast.frequency === 'diario' && forecast.statusByDay?.[date] === 'paga') return false;
	return ocorreNoDia(forecast, date);
}

export function statusNoDia(
	forecast: Forecast,
	date: string,
	today: string
): 'paga' | 'prevista' | 'atrasada' | null {
	if (!ocorreNoDia(forecast, date)) return null;
	if (forecast.frequency === 'diario' && forecast.statusByDay?.[date] === 'paga') return 'paga';
	if (date < today) return 'atrasada';
	return 'prevista';
}

/** Diário fica de fora: não é um valor mensal único. */
export function aplicavelNoMes(forecast: Forecast, monthRef: string): boolean {
	if (forecast.frequency === 'diario') return false;
	if (forecast.frequency === 'mensal') {
		if (monthRef < forecast.date.slice(0, 7)) return false;
		const [year, month] = monthRef.split('-').map(Number);
		const day = partes(forecast.date).day;
		if (day > diasNoMes(year, month)) return false;
		const occurrence = `${monthRef}-${forecast.date.slice(-2)}`;
		if (forecast.endsOn && occurrence > forecast.endsOn) return false;
		if (forecast.excludedDates?.includes(occurrence)) return false;
		return true;
	}
	return forecast.date.slice(0, 7) === monthRef;
}

export function excluirOcorrencia(forecast: Forecast, date: string): Forecast {
	return {
		...forecast,
		excludedDates: [...(forecast.excludedDates ?? []), date]
	};
}

export function definirValorDoDia(forecast: Forecast, date: string, amount: number): Forecast {
	return {
		...forecast,
		amountsByDay: { ...forecast.amountsByDay, [date]: amount }
	};
}

export function aplicarASerie(original: Forecast, edited: Forecast): Forecast {
	const series: Forecast = { ...edited, id: original.id };
	delete series.amountsByDay;
	return series;
}

export function marcarDiaPago(forecast: Forecast, date: string, transactionId: string): Forecast {
	return {
		...forecast,
		statusByDay: { ...forecast.statusByDay, [date]: 'paga' },
		paymentsByDay: { ...forecast.paymentsByDay, [date]: transactionId }
	};
}

export function reverterDia(forecast: Forecast, date: string): Forecast {
	const statusByDay = { ...forecast.statusByDay };
	const paymentsByDay = { ...forecast.paymentsByDay };
	delete statusByDay[date];
	delete paymentsByDay[date];
	return { ...forecast, statusByDay, paymentsByDay };
}

export function desvincularPagamento(forecasts: Forecast[], transactionId: string): Forecast[] {
	let changed = false;
	const updated = forecasts.map((item) => {
		const days = Object.entries(item.paymentsByDay ?? {})
			.filter(([, id]) => id === transactionId)
			.map(([day]) => day);
		if (days.length === 0) return item;
		changed = true;
		return days.reduce((current, day) => reverterDia(current, day), item);
	});
	return changed ? updated : forecasts;
}
