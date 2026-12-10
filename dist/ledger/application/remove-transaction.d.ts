import type { LedgerRepository } from '../ports/ledger-repository';
export declare function removerTransacao(repository: LedgerRepository, id: string): Promise<void>;
