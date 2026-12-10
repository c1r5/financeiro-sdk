import { CATEGORIES, isDebt } from '../categories/catalog';
import type { TransactionCategory } from '../ledger/domain/transaction';

/**
 * Base de gasto da faixa. `cash` olha só o que saiu da conta; `cash+card` soma
 * também a compra no cartão, pela competência do ciclo, nunca pelo pagamento da
 * fatura.
 */
export type SpendingBasis = 'cash' | 'cash+card';

/**
 * Categorias que a faixa geral aceita: saída por consumo. Poupança e
 * investimento saem por destino, dívida, impostos e transferência têm leitura
 * própria, e cartão é medido pela fatura.
 */
export const BAND_CATEGORIES: ReadonlySet<TransactionCategory> = new Set(
	CATEGORIES.filter(
		(category) =>
			category.flow.includes('expense') &&
			!isDebt(category.value) &&
			category.value !== 'savings' &&
			category.value !== 'investment'
	).map((category) => category.value)
);

export function isBandCategory(category: TransactionCategory): boolean {
	return BAND_CATEGORIES.has(category);
}
