/**
 * Como a semana começa: `mon` ancora na segunda-feira da semana de `asOf`;
 * `cycle` divide o ciclo em blocos de sete dias a partir do início.
 */
export type WeekMode = 'mon' | 'cycle';
export interface WeekBounds {
    start: string;
    end: string;
    days: number;
}
/**
 * Janela semanal dentro do ciclo. `asOf` é limitado ao ciclo antes de qualquer
 * conta, e as duas pontas também: a semana de segunda que começa antes do
 * salário sobe para o início do ciclo, e a que passaria da véspera do próximo
 * salário é cortada nele. É a mesma regra do `division week` do CLI.
 */
export declare function weekBounds(cycle: {
    start: string;
    end: string;
}, asOf: string, mode: WeekMode): WeekBounds;
