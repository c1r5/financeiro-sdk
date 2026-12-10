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
/** Último dia civil de `YYYY-MM`, derivado de `daysInMonth`. */
export declare function lastDayOfMonth(month: string): string;
/** Mês anterior a `YYYY-MM`. */
export declare function previousMonth(month: string): string;
/**
 * Meses de `start` a `end`, inclusive nas pontas, em ordem ascendente.
 * `start > end` devolve lista vazia; intervalo acima de 1200 meses é cortado
 * em 1200 elementos.
 */
export declare function monthsBetween(start: string, end: string): string[];
/**
 * Dias civis de `from` até `to`, com sinal: positivo quando `to` é depois.
 * Serve para saldo e fatura, onde a direção importa; para distância use
 * `daysApart`.
 */
export declare function daysBetween(from: string, to: string): number;
/** Distância absoluta em dias entre duas datas civis. */
export declare function daysApart(from: string, to: string): number;
/** Dias de `today` até `limit`, sem sinal: zero quando o limite já passou. */
export declare function daysUntil(today: string, limit: string): number;
/** `date` se ela não passar de `limit`, senão `limit`. Comparação lexicográfica. */
export declare function clampDate(date: string, limit: string): string;
/**
 * Segunda-feira da semana de `date`, com a semana começando na segunda.
 * Domingo (`weekday` 0) volta seis dias, não avança um.
 */
export declare function weekMonday(date: string): string;
/**
 * Janela de datas civis da fatura de `month`, com fechamento em `closingDay`:
 * `[dia seguinte ao fechamento do mês anterior, fechamento deste mês]`.
 * A convenção é a de `invoiceReferenceFor`, onde a compra feita depois do
 * fechamento cai na fatura seguinte. `closingDay` acima do último dia do mês
 * satura nesse último dia.
 */
export declare function billingDays(month: string, closingDay: number): {
    start: string;
    end: string;
};
