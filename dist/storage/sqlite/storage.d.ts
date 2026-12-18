import type { Storage } from '../ports';
import type { SqliteDriver } from './driver';
/**
 * Monta a porta `Storage` sobre o driver já migrado. A transação da porta é
 * assíncrona porque `work` é; o driver é síncrono, então a transação aberta
 * permanece no mesmo processo até o `COMMIT`.
 */
export declare function createStorage(db: SqliteDriver): Storage;
