import { CATEGORIES, isDebt, type Category } from '../categories/catalog';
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
export function bandCategories(catalog: Category[] = CATEGORIES): ReadonlySet<TransactionCategory> {
	return new Set(
		catalog
			.filter(
				(category) =>
					category.flow.includes('expense') &&
					!isDebt(category.value, catalog) &&
					category.value !== 'savings' &&
					category.value !== 'investment'
			)
			.map((category) => category.value)
	);
}

export const BAND_CATEGORIES: ReadonlySet<TransactionCategory> = bandCategories();

export function isBandCategory(
	category: TransactionCategory,
	catalog: Category[] = CATEGORIES
): boolean {
	return bandCategories(catalog).has(category);
}
