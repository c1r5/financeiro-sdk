import type { Cycle } from '../cycle/resolve';

/**
 * Avisos do limite, na ordem em que o CLI os emite. Todos já existiam no
 * `division daily` do financeiro-cli 0.4.3; o SDK só tipa os mesmos nove nomes.
 */
export type LimitWarning =
	| 'no_income'
	| 'negative_remaining'
	| 'cycle_not_started'
	| 'cycle_ended'
	| 'missing_payment'
	| 'no_next_income'
	| 'debt_excess'
	| 'reserve_excess'
	| 'net_negative';

export interface LimitWarningInput {
	income: number;
	remaining: number;
	debtsExcess: number;
	reserveExcess: number;
	cycle: Pick<Cycle, 'start' | 'end' | 'daysRemaining'>;
	asOf: string;
	/** Recorrência de faixa dada como paga sem o lançamento vinculado. */
	missingPayment: boolean;
	/** O ciclo não tem salário algum depois da abertura. */
	noNextIncome: boolean;
}

/**
 * Avisos do ciclo, na ordem do CLI. `net_negative` só existe quando há excesso
 * a descontar: sem excesso o líquido é igual à sobra e `negative_remaining` já
 * cobre o caso.
 *
 * Sem renda o CLI não fala de excesso, embora `excess` seja aritmética pura e
 * tudo fique acima de um balde zerado: o teto zero não significa nada e
 * `no_income` já explica o ciclo. A supressão mora aqui, onde cada aviso é
 * decidido, e não em `excess`, que só soma e subtrai.
 */
export function limitWarnings(input: LimitWarningInput): LimitWarning[] {
	const warnings: LimitWarning[] = [];
	const hasIncome = input.income > 0;
	if (input.income === 0) warnings.push('no_income');
	if (input.remaining < 0) warnings.push('negative_remaining');
	if (input.asOf < input.cycle.start) warnings.push('cycle_not_started');
	if (input.cycle.daysRemaining <= 0) warnings.push('cycle_ended');
	if (input.missingPayment) warnings.push('missing_payment');
	if (input.noNextIncome) warnings.push('no_next_income');
	if (hasIncome && input.debtsExcess > 0) warnings.push('debt_excess');
	if (hasIncome && input.reserveExcess > 0) warnings.push('reserve_excess');
	if (
		hasIncome &&
		input.debtsExcess + input.reserveExcess > 0 &&
		input.remaining - input.debtsExcess - input.reserveExcess < 0
	) {
		warnings.push('net_negative');
	}
	return warnings;
}
