import type { TransactionCategory } from '../ledger/domain/transaction';
export type CategoryFlow = 'income' | 'expense';
export interface Category {
    value: TransactionCategory;
    flow: CategoryFlow[];
    group?: 'debt';
}
export declare const CATEGORIES: Category[];
export declare function categoriesByFlow(flow: CategoryFlow): Category[];
/**
 * Confere uma categoria vinda de fora (JSON importado, cliente) contra o
 * catálogo. O tipo `TransactionCategory` segue sendo o contrato público: esta
 * guarda existe para o compilador não alcançar, e devolve o tipo já estreitado.
 */
export declare function assertKnownCategory(value: string): TransactionCategory;
export declare function isDebt(category: TransactionCategory | undefined): boolean;
