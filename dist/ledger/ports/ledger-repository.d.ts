import type { Account } from '../domain/account';
import type { Transaction } from '../domain/transaction';
/** Persistência do razão. O SDK não escolhe o banco. */
export interface LedgerRepository {
    listarContas(): Promise<Account[]>;
    gravarConta(account: Account): Promise<void>;
    listarTransacoes(): Promise<Transaction[]>;
    incluirTransacao(transaction: Transaction): Promise<void>;
    removerTransacao(id: string): Promise<void>;
}
