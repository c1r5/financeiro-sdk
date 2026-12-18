import type { Account } from '../domain/account';
import type { Transaction } from '../domain/transaction';
/** Persistência do razão. O SDK não escolhe o banco. */
export interface LedgerRepository {
    listAccounts(): Promise<Account[]>;
    saveAccount(account: Account): Promise<void>;
    /** Remove a conta. Id ausente não é erro, igual ao lançamento. */
    deleteAccount(id: string): Promise<void>;
    listTransactions(): Promise<Transaction[]>;
    insertTransaction(transaction: Transaction): Promise<void>;
    deleteTransaction(id: string): Promise<void>;
}
