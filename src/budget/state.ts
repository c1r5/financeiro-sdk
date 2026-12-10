/**
 * Status do teto por categoria. O número 90 é o mesmo da semana, mas a regra
 * não é: aqui ele compara o consumo de uma categoria com o teto dela; na
 * semana, o gasto com a capacidade da semana. Por isso a constante é comum e a
 * função, não.
 *
 * O limiar do uso de limite de cartão (80/100, em `indicators/state.ts`) mede
 * outra grandeza e continua separado.
 */
export const CEILING_NEAR_PERCENT = 90;

export type BudgetStatus = 'ok' | 'near' | 'over';

/**
 * `remaining` negativo vence o percentual: estourar com teto zero continua
 * `over`, mesmo sem percentual para olhar.
 */
export function budgetStatus(remaining: number, percent: number | null): BudgetStatus {
	if (remaining < 0) return 'over';
	if (percent !== null && percent >= CEILING_NEAR_PERCENT) return 'near';
	return 'ok';
}
