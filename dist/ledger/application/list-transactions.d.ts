import type { TransactionType, Transaction } from '../domain/transaction';
import type { LedgerRepository } from '../ports/ledger-repository';
export interface TransactionFilter {
    month?: number;
    year?: number;
    type?: TransactionType;
    text?: string;
}
export declare function listarTransacoes(repository: LedgerRepository, filter?: TransactionFilter): Promise<Transaction[]>;
