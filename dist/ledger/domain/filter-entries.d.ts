import type { TransactionType, Transaction } from './transaction';
export declare function filterByMonth(transactions: Transaction[], month: number, year: number): Transaction[];
export declare function filterByType(transactions: Transaction[], type: TransactionType): Transaction[];
export declare function searchEntries(transactions: Transaction[], search: string): Transaction[];
