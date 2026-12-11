import { CEILING_NEAR_PERCENT } from '../budget/state';
import { excess } from '../limit/daily';

/** Teto diário da regra da sobra, em centavos: R$ 70 por dia. */
export const WEEKLY_THRESHOLD = 7000;

export type OvertakeStatus = 'ok' | 'near' | 'over';

export interface OvertakeRuleInput {
	/** Gastos já realizados na janela semanal. */
	spent: number;
	/** Dias de `weekBounds`; zero não tem média. */
	days: number;
	dailyLimitNet: number;
	/** O que ainda vai sair na janela, ainda não gasto. */
	committed?: number;
	/** Teto diário da regra; o padrão é `WEEKLY_THRESHOLD`. */
	threshold?: number;
}

export interface OvertakeRule {
	average: number;
	overage: number;
	nextWeekCap: number;
	status: OvertakeStatus;
}

/**
 * Regra do domingo: a média da semana acima do teto diário vira desconto na
 * semana seguinte, e a capacidade resta limitada pela sobra do dia.
 *
 * O status olha o saldo depois do comprometido: `remaining = cap - spent -
 * committed`, como no CLI. Só o saldo e o status enxergam `committed`; a
 * média, o excesso e a capacidade seguinte medem o que já saiu, então somar o
 * comprometido em `spent` inventaria média e estouro que não existem.
 *
 * O percentual compara o realizado com a capacidade da semana, uma grandeza
 * diferente da do teto por categoria: o que as duas regras dividem é a
 * constante (`CEILING_NEAR_PERCENT`), nunca a função.
 *
 * `days <= 0` devolve a média zero em vez de dividir por zero: a janela vazia
 * não tem gasto diário a comparar.
 */
export function overtakeRule(input: OvertakeRuleInput): OvertakeRule {
	const threshold = input.threshold ?? WEEKLY_THRESHOLD;
	const committed = input.committed ?? 0;
	const cap = input.dailyLimitNet * input.days;
	const remaining = cap - input.spent - committed;
	const percent = cap > 0 ? Math.round((input.spent * 100) / cap) : null;
	let status: OvertakeStatus = 'ok';
	if (remaining < 0) status = 'over';
	else if (percent !== null && percent >= CEILING_NEAR_PERCENT) status = 'near';
	const overage = excess(input.spent, threshold * input.days);
	return {
		average: input.days > 0 ? Math.round(input.spent / input.days) : 0,
		overage,
		nextWeekCap: Math.max(0, input.dailyLimitNet * 7 - overage),
		status
	};
}
