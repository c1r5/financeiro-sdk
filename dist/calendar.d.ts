/** Conta de datas civis em UTC. O fuso local não entra no resultado. */
export declare function daysInMonth(year: number, month: number): number;
export declare function utcDate(year: number, month: number, day: number): string;
export declare function parts(iso: string): {
    year: number;
    month: number;
    day: number;
};
export declare function addDays(iso: string, days: number): string;
export declare function weekday(iso: string): number;
/** `referencia` é `YYYY-MM`. Meses negativos usam a mesma divisão de `Math.floor`. */
export declare function advanceMonth(reference: string, months: number): string;
