import type { Balances } from '../domain/balances';
import type { Clock } from '../ports/clock';
import type { LedgerRepository } from '../ports/ledger-repository';
export declare function consultarSaldos(repository: LedgerRepository, clock: Clock): Promise<Balances>;
