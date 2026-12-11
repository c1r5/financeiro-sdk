import { type Category } from '../categories/catalog';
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
export declare function bandCategories(catalog?: Category[]): ReadonlySet<TransactionCategory>;
export declare const BAND_CATEGORIES: ReadonlySet<TransactionCategory>;
export declare function isBandCategory(category: TransactionCategory, catalog?: Category[]): boolean;
