import type { ReserveTarget } from '../document/schema';
export type CoverageStatus = 'met' | 'below' | 'insufficient' | 'unknown';
export type ReserveCoverageStatus = 'met' | 'insufficient' | 'unknown';
export type ReserveCoverageWarning = 'no_history' | 'no_basis' | 'target_passed';
export interface CoverageInput {
    reserveBalance: number;
    essentialMonthly: number;
    targetMonths: number;
}
export interface Coverage {
    /** Meses de despesa essencial que a reserva cobre; `null` sem base. */
    months: number | null;
    /** Quanto da meta a reserva cobre, em pontos percentuais inteiros. */
    percentOfTarget: number | null;
    /** Reserva faltante para a meta, com sinal. */
    gap: number | null;
    status: CoverageStatus;
}
export interface ReserveCoverage {
    coverageBps: number | null;
    months: number | null;
    percentOfTarget: number | null;
    gap: number | null;
    status: ReserveCoverageStatus;
    targetMonths: number;
    targetAmount: number | null;
    monthlyContribution: number;
    monthsToTarget: number | null;
    targetDate: string | null;
    requiredMonthly: number | null;
    warnings: ReserveCoverageWarning[];
}
export interface ReserveCoverageInput {
    reserveBalance: number;
    essentialMonthly: number;
    target: ReserveTarget | null;
    asOf: string;
    requestedCycles?: number;
    usedCycles?: number;
}
/**
 * Cobertura da reserva em meses de despesa essencial. Sem base
 * (`essentialMonthly <= 0`) não existe razão: `months`, `percentOfTarget` e
 * `gap` ficam nulos e o status é `unknown`, nunca divisão por zero.
 *
 * O status só olha a razão e a meta: `met` quando a reserva alcança os meses
 * pedidos, `insufficient` quando não cobre nem um mês (reserva nula ou
 * negativa) e `below` no meio.
 */
export declare function coverage(input: CoverageInput): Coverage;
export declare function reserveCoverage(input: ReserveCoverageInput): ReserveCoverage;
