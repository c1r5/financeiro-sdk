/** Conta de datas civis em UTC. O fuso local não entra no resultado. */

export function diasNoMes(year: number, month: number): number {
	return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function dataUtc(year: number, month: number, day: number): string {
	const date = new Date(Date.UTC(year, month - 1, day));
	const utcYear = date.getUTCFullYear();
	const utcMonth = String(date.getUTCMonth() + 1).padStart(2, '0');
	const utcDay = String(date.getUTCDate()).padStart(2, '0');
	return `${utcYear}-${utcMonth}-${utcDay}`;
}

export function partes(iso: string): { year: number; month: number; day: number } {
	const [year, month, day] = iso.split('-').map(Number);
	return { year, month, day };
}

export function somarDias(iso: string, days: number): string {
	const { year, month, day } = partes(iso);
	return dataUtc(year, month, day + days);
}

export function diaDaSemana(iso: string): number {
	const { year, month, day } = partes(iso);
	return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** `referencia` é `YYYY-MM`. Meses negativos usam a mesma divisão de `Math.floor`. */
export function avancarMes(reference: string, months: number): string {
	const [year, month] = reference.split('-').map(Number);
	const index = year * 12 + (month - 1) + months;
	const newYear = Math.floor(index / 12);
	const newMonth = index - newYear * 12;
	return `${newYear}-${String(newMonth + 1).padStart(2, '0')}`;
}
