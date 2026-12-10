import type { TransactionCategory } from '../ledger/domain/transaction';
export type CategoryFlow = 'income' | 'expense';
export interface Category {
    value: TransactionCategory;
    flow: CategoryFlow[];
    group?: 'debt';
}
export declare const CATEGORIES: Category[];
export declare function categoriesByFlow(flow: CategoryFlow): Category[];
export declare function isDebt(category: TransactionCategory | undefined): boolean;
