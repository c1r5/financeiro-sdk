import type { Recurring } from './recurring';
/** O dia existe no mês civil; dia 0 ou negativo nunca existe. */
export declare function dayExistsInMonth(year: number, month: number, day: number): boolean;
/**
 * Data da ocorrência em `monthRef`, ou `null` quando o dia não existe no mês
 * ou a data fica fora da vigência de `occurrence/window`.
 */
export declare function occurrenceDate(recurring: Recurring, monthRef: string): string | null;
/** A recorrência tem ocorrência válida no mês, isto é, `occurrenceDate` não é `null`. */
export declare function appliesInMonth(recurring: Recurring, monthRef: string): boolean;
