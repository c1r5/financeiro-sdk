import { weekday } from '../calendar';

/**
 * O dia da semana de `date` está na lista. Lista ausente ou vazia não casa
 * nenhum dia: o filtro só abre quando o chamador declara os dias.
 */
export function matchesWeekdays(date: string, weekdays: readonly number[] | undefined): boolean {
	return (weekdays ?? []).includes(weekday(date));
}
