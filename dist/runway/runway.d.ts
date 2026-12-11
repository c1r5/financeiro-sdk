import type { ProjectedDay } from '../projection/projection';
export type RunwayStatus = 'safe' | 'tight' | 'shortfall';
export type RunwayWarning = 'no_fixed_costs' | 'negative_available' | 'lowest_at_horizon';
export interface RunwayInput {
    projected: ProjectedDay[];
    available: number;
    essentialMonthly: number;
    safetyMargin: number;
    asOf: string;
}
export interface Runway {
    lowest: {
        date: string;
        balance: number;
    };
    daysToMargin: number;
    status: RunwayStatus;
    runwayDays: number | null;
    cashDays: number;
    dailyFixed: number;
    warnings: RunwayWarning[];
}
/**
 * Status contra `safetyMargin`, como na RFC-015: `safe` se o menor saldo
 * alcança a margem, `tight` se fica entre zero (inclusive) e a margem, e
 * `shortfall` se fica negativo. `daysToMargin` é 0 quando nenhum dia cai
 * abaixo da margem; senão o primeiro dia com saldo menor que ela, contando
 * `asOf` como 1.
 */
export declare function runway(input: RunwayInput): Runway;
