import type { Settings } from '../../settings/settings';
import type { LedgerRepository } from '../../ledger/ports/ledger-repository';
import type { IdempotencyStore, SingletonStore } from '../ports';
import type { SqliteDriver } from './driver';
export declare function sqliteSettings(db: SqliteDriver): SingletonStore<Settings>;
/**
 * Contas e lançamentos. A ordem é `created_at, id` nas duas listas, a mesma
 * que os serviços do ledger esperam ao recompor saldo.
 */
export declare function sqliteLedger(db: SqliteDriver): LedgerRepository;
export declare function sqliteIdempotency(db: SqliteDriver): IdempotencyStore;
