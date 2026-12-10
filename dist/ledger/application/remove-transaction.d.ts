import type { LedgerRepository } from '../ports/ledger-repository';
export declare function removeTransaction(repository: LedgerRepository, id: string): Promise<void>;
