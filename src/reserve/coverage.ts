import { daysBetween } from '../calendar';
import { CivilDate } from '../ledger/domain/civil-date';
import type { ReserveTarget } from '../document/schema';
import { DomainError } from '../ledger/domain/error';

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
export function coverage(input: CoverageInput): Coverage {
	if (!(input.targetMonths > 0)) throw new DomainError('invalid_amount');

	if (!(input.essentialMonthly > 0)) {
		return { months: null, percentOfTarget: null, gap: null, status: 'unknown' };
	}

	const months = input.reserveBalance / input.essentialMonthly;
	return {
		months,
		percentOfTarget: Math.round((months / input.targetMonths) * 100),
		gap: input.targetMonths * input.essentialMonthly - input.reserveBalance,
		status: coverageStatus(months, input.targetMonths)
	};
}

export function reserveCoverage(input: ReserveCoverageInput): ReserveCoverage {
	const target = input.target ?? { targetMonths: 6, monthlyContribution: 0, updatedAt: '' };
	if (!Number.isInteger(target.targetMonths) || target.targetMonths < 1 || target.targetMonths > 24) {
		throw new DomainError('invalid_amount');
	}
	const monthlyContribution = target.monthlyContribution ?? 0;
	if (!Number.isSafeInteger(monthlyContribution) || monthlyContribution < 0) {
		throw new DomainError('invalid_amount');
	}
	const base = coverage({
		reserveBalance: input.reserveBalance,
		essentialMonthly: input.essentialMonthly,
		targetMonths: target.targetMonths
	});
	const targetAmount = input.essentialMonthly > 0 ? target.targetMonths * input.essentialMonthly : null;
	const gap = targetAmount === null ? null : Math.max(0, targetAmount - input.reserveBalance);
	const monthsToTarget = gap === null
		? null
		: gap === 0
			? 0
			: monthlyContribution > 0
				? Math.ceil(gap / monthlyContribution)
				: null;
	const targetDate = target.targetDate ?? null;
	if (targetDate !== null) CivilDate.from(targetDate);
	CivilDate.from(input.asOf);
	const monthsUntilTarget = targetDate === null ? null : monthDistance(input.asOf.slice(0, 7), targetDate.slice(0, 7));
	const requiredMonthly = gap === null || monthsUntilTarget === null
		? null
		: Math.ceil(gap / Math.max(1, monthsUntilTarget));
	const warnings: ReserveCoverageWarning[] = [];
	if ((input.requestedCycles ?? 0) > 0 && (input.usedCycles ?? 0) < (input.requestedCycles ?? 0)) {
		warnings.push('no_history');
	}
	if (input.essentialMonthly <= 0) warnings.push('no_basis');
	if (monthsUntilTarget !== null && monthsUntilTarget <= 0) warnings.push('target_passed');
	return {
		...base,
		coverageBps: base.months === null ? null : Math.round((input.reserveBalance * 100) / input.essentialMonthly),
		months: base.months,
		percentOfTarget: base.percentOfTarget,
		targetMonths: target.targetMonths,
		targetAmount,
		gap,
		monthlyContribution,
		monthsToTarget,
		targetDate,
		requiredMonthly,
		status: base.months === null ? 'unknown' : base.months >= target.targetMonths ? 'met' : 'insufficient',
		warnings: [...new Set(warnings)]
	};
}

function monthDistance(from: string, to: string): number {
	const months = Number(to.slice(0, 4)) * 12 + Number(to.slice(5, 7)) - Number(from.slice(0, 4)) * 12 - Number(from.slice(5, 7));
	return months;
}

function coverageStatus(months: number, targetMonths: number): CoverageStatus {
	if (months >= targetMonths) return 'met';
	if (months <= 0) return 'insufficient';
	return 'below';
}
