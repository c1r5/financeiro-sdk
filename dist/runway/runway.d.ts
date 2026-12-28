import type { ProjectedDay } from '../projection/projection';
export type RunwayStatus = 'safe' | 'tight' | 'shortfall';
export type RunwayWarning = 'no_fixed_costs' | 'negative_available' | 'lowest_at_horizon' | 'no_history';
export interface RunwayInput {
    projected: ProjectedDay[];
    available: number;
    essentialMonthly: number;
    safetyMargin: number;
    asOf: string;
    /** `false` quando não há ciclo fechado e o custo fixo vem do ciclo corrente. */
    hasHistory?: boolean;
}
export interface Runway {
    lowest: {
        date: string;
        balance: number;
        daysFromAsOf: number;
    };
    status: RunwayStatus;
    gap: number;
    dailyReduction: number;
    fixedMonthly: number;
    dailyFixed: number;
    cashDays: number | null;
    runwayDays: number | null;
    warnings: RunwayWarning[];
}
/**
 * Status contra `safetyMargin`, como na RFC-015: `safe` se o menor saldo
 * alcança a margem, `tight` se fica entre zero (inclusive) e a margem, e
 * `shortfall` se fica negativo. `lowest.daysFromAsOf` conta `asOf` como 1.
 */
export declare function runway(input: RunwayInput): Runway;
