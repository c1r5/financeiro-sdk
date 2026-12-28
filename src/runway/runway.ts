import { daysBetween } from '../calendar';
import type { ProjectedDay } from '../projection/projection';

export type RunwayStatus = 'safe' | 'tight' | 'shortfall';

export type RunwayWarning =
	| 'no_fixed_costs'
	| 'negative_available'
	| 'lowest_at_horizon'
	| 'no_history';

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
	lowest: { date: string; balance: number; daysFromAsOf: number };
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
export function runway(input: RunwayInput): Runway {
	const { projected, available, essentialMonthly, safetyMargin, asOf } = input;
	const lowest = lowestDay(projected, asOf);
	const fixedMonthly = essentialMonthly;
	const dailyFixed = Math.ceil(fixedMonthly / 30);
	const gap = Math.max(0, safetyMargin - lowest.balance);
	const dailyReduction = gap > 0 ? Math.ceil(gap / lowest.daysFromAsOf) : 0;
	return {
		lowest,
		status: runwayStatus(lowest.balance, safetyMargin),
		gap,
		dailyReduction,
		fixedMonthly,
		dailyFixed,
		cashDays: dailyFixed > 0 ? Math.max(0, Math.floor(available / dailyFixed)) : null,
		runwayDays: countRunwayDays(projected, asOf, available),
		warnings: runwayWarnings(
			fixedMonthly,
			available,
			projected,
			lowest,
			input.hasHistory !== false
		)
	};
}

function lowestDay(projected: ProjectedDay[], asOf: string): Runway['lowest'] {
	let lowest = projected[0];
	for (const day of projected) {
		if (day.projectedBalance < lowest.projectedBalance) lowest = day;
	}
	return {
		date: lowest.date,
		balance: lowest.projectedBalance,
		daysFromAsOf: daysBetween(asOf, lowest.date) + 1
	};
}

function runwayStatus(balance: number, safetyMargin: number): RunwayStatus {
	if (balance < 0) return 'shortfall';
	if (balance < safetyMargin) return 'tight';
	return 'safe';
}

function countRunwayDays(projected: ProjectedDay[], asOf: string, available: number): number | null {
	if (available < 0) return 0;
	return daysToThreshold(projected, asOf, 0) || null;
}

function daysToThreshold(projected: ProjectedDay[], asOf: string, threshold: number): number {
	for (const day of projected) {
		if (day.projectedBalance < threshold) return daysBetween(asOf, day.date) + 1;
	}
	return 0;
}

function runwayWarnings(
	fixedMonthly: number,
	available: number,
	projected: ProjectedDay[],
	lowest: { date: string; balance: number },
	hasHistory: boolean
): RunwayWarning[] {
	const warnings: RunwayWarning[] = [];
	if (!hasHistory) warnings.push('no_history');
	if (fixedMonthly === 0) warnings.push('no_fixed_costs');
	if (available < 0) warnings.push('negative_available');
	if (projected.length > 0 && lowest.date === projected[projected.length - 1].date) {
		warnings.push('lowest_at_horizon');
	}
	return warnings;
}
