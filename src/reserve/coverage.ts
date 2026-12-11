import { DomainError } from '../ledger/domain/error';

export type CoverageStatus = 'met' | 'below' | 'insufficient' | 'unknown';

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
	/**
	 * Reserva faltante para a meta, **sinalizada**: positivo quando falta,
	 * negativo quando a reserva passou da meta. A RFC-012 do CLI aplica
	 * `max(0, ...)`; o clamp é do cliente, o SDK preserva o sinal.
	 */
	gap: number | null;
	status: CoverageStatus;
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

function coverageStatus(months: number, targetMonths: number): CoverageStatus {
	if (months >= targetMonths) return 'met';
	if (months <= 0) return 'insufficient';
	return 'below';
}
