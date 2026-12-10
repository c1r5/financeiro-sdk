/**
 * O dia da semana de `date` está na lista. Lista ausente ou vazia não casa
 * nenhum dia: o filtro só abre quando o chamador declara os dias.
 */
export declare function matchesWeekdays(date: string, weekdays: readonly number[] | undefined): boolean;
