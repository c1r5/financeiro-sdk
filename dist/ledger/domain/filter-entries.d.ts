import type { TransactionType, Transaction } from './transaction';
export declare function filtrarPorMes(transactions: Transaction[], month: number, year: number): Transaction[];
export declare function filtrarPorTipo(transactions: Transaction[], type: TransactionType): Transaction[];
export declare function buscar(transactions: Transaction[], search: string): Transaction[];
