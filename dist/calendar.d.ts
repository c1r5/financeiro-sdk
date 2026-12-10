/** Conta de datas civis em UTC. O fuso local não entra no resultado. */
export declare function diasNoMes(year: number, month: number): number;
export declare function dataUtc(year: number, month: number, day: number): string;
export declare function partes(iso: string): {
    year: number;
    month: number;
    day: number;
};
export declare function somarDias(iso: string, days: number): string;
export declare function diaDaSemana(iso: string): number;
/** `referencia` é `YYYY-MM`. Meses negativos usam a mesma divisão de `Math.floor`. */
export declare function avancarMes(reference: string, months: number): string;
