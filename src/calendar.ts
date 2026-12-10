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
