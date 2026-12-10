/** Conta de datas civis em UTC. O fuso local não entra no resultado. */

export function daysInMonth(year: number, month: number): number {
	return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function utcDate(year: number, month: number, day: number): string {
	const date = new Date(Date.UTC(year, month - 1, day));
	const utcYear = date.getUTCFullYear();
	const utcMonth = String(date.getUTCMonth() + 1).padStart(2, '0');
	const utcDay = String(date.getUTCDate()).padStart(2, '0');
	return `${utcYear}-${utcMonth}-${utcDay}`;
}

export function parts(iso: string): { year: number; month: number; day: number } {
	const [year, month, day] = iso.split('-').map(Number);
	return { year, month, day };
}

export function addDays(iso: string, days: number): string {
	const { year, month, day } = parts(iso);
	return utcDate(year, month, day + days);
}

export function weekday(iso: string): number {
	const { year, month, day } = parts(iso);
	return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** `referencia` é `YYYY-MM`. Meses negativos usam a mesma divisão de `Math.floor`. */
export function advanceMonth(reference: string, months: number): string {
	const [year, month] = reference.split('-').map(Number);
	const index = year * 12 + (month - 1) + months;
	const newYear = Math.floor(index / 12);
	const newMonth = index - newYear * 12;
	return `${newYear}-${String(newMonth + 1).padStart(2, '0')}`;
}

/** Teto de `monthsBetween`. Intervalo maior é cortado, não rejeitado. */
const MAX_MONTHS_BETWEEN = 1200;

/** Último dia civil de `YYYY-MM`, derivado de `daysInMonth`. */
export function lastDayOfMonth(month: string): string {
	const [year, monthNumber] = month.split('-').map(Number);
	return utcDate(year, monthNumber, daysInMonth(year, monthNumber));
}

/** Mês anterior a `YYYY-MM`. */
export function previousMonth(month: string): string {
	return advanceMonth(month, -1);
}

/**
 * Meses de `start` a `end`, inclusive nas pontas, em ordem ascendente.
 * `start > end` devolve lista vazia; intervalo acima de 1200 meses é cortado
 * em 1200 elementos.
 */
export function monthsBetween(start: string, end: string): string[] {
	const months: string[] = [];
	if (start > end) return months;
	let cursor = start;
	while (cursor <= end && months.length < MAX_MONTHS_BETWEEN) {
		months.push(cursor);
		cursor = advanceMonth(cursor, 1);
	}
	return months;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Dias civis de `from` até `to`, com sinal: positivo quando `to` é depois.
 * Serve para saldo e fatura, onde a direção importa; para distância use
 * `daysApart`.
 */
export function daysBetween(from: string, to: string): number {
	const start = parts(from);
	const end = parts(to);
	const startMs = Date.UTC(start.year, start.month - 1, start.day);
	const endMs = Date.UTC(end.year, end.month - 1, end.day);
	return Math.round((endMs - startMs) / DAY_MS);
}

/** Distância absoluta em dias entre duas datas civis. */
export function daysApart(from: string, to: string): number {
	return Math.abs(daysBetween(from, to));
}

/** Dias de `today` até `limit`, sem sinal: zero quando o limite já passou. */
export function daysUntil(today: string, limit: string): number {
	return Math.max(0, daysBetween(today, limit));
}

/** `date` se ela não passar de `limit`, senão `limit`. Comparação lexicográfica. */
export function clampDate(date: string, limit: string): string {
	return date <= limit ? date : limit;
}

/**
 * Segunda-feira da semana de `date`, com a semana começando na segunda.
 * Domingo (`weekday` 0) volta seis dias, não avança um.
 */
export function weekMonday(date: string): string {
	const delta = (weekday(date) + 6) % 7;
	return addDays(date, -delta);
}

/**
 * Janela de datas civis da fatura de `month`, com fechamento em `closingDay`:
 * `[dia seguinte ao fechamento do mês anterior, fechamento deste mês]`.
 * A convenção é a de `invoiceReferenceFor`, onde a compra feita depois do
 * fechamento cai na fatura seguinte. `closingDay` acima do último dia do mês
 * satura nesse último dia.
 */
export function billingDays(month: string, closingDay: number): { start: string; end: string } {
	const previous = previousMonth(month);
	const [previousYear, previousMonthNumber] = previous.split('-').map(Number);
	const previousClosing = Math.min(closingDay, daysInMonth(previousYear, previousMonthNumber));
	const [year, monthNumber] = month.split('-').map(Number);
	const closing = Math.min(closingDay, daysInMonth(year, monthNumber));
	return {
		start: addDays(utcDate(previousYear, previousMonthNumber, previousClosing), 1),
		end: utcDate(year, monthNumber, closing)
	};
}
