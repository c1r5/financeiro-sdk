import { daysBetween } from '../calendar';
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
	lowest: { date: string; balance: number };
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
export function runway(input: RunwayInput): Runway {
	const { projected, available, essentialMonthly, safetyMargin, asOf } = input;
	const lowest = lowestDay(projected);
	const dailyFixed = Math.ceil(essentialMonthly / 30);
	return {
		lowest,
		daysToMargin: daysToThreshold(projected, asOf, safetyMargin),
		status: runwayStatus(lowest.balance, safetyMargin),
		runwayDays: countRunwayDays(projected, asOf, available),
		cashDays: available <= 0 || dailyFixed <= 0 ? 0 : Math.floor(available / dailyFixed),
		dailyFixed,
		warnings: runwayWarnings(essentialMonthly, available, projected, lowest)
	};
}

function lowestDay(projected: ProjectedDay[]): { date: string; balance: number } {
	let lowest = projected[0];
	for (const day of projected) {
		if (day.projectedBalance < lowest.projectedBalance) lowest = day;
	}
	return { date: lowest.date, balance: lowest.projectedBalance };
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
	essentialMonthly: number,
	available: number,
	projected: ProjectedDay[],
	lowest: { date: string; balance: number }
): RunwayWarning[] {
	const warnings: RunwayWarning[] = [];
	if (essentialMonthly === 0) warnings.push('no_fixed_costs');
	if (available < 0) warnings.push('negative_available');
	if (projected.length > 0 && lowest.date === projected[projected.length - 1].date) {
		warnings.push('lowest_at_horizon');
	}
	return warnings;
}
