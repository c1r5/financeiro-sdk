import type { SqliteDriverFactory } from './driver';
/**
 * Driver padrão sobre `bun:sqlite`. É o único arquivo do pacote que importa
 * runtime e o único liberado pela guarda de pureza.
 */
export declare const bunSqliteDriver: SqliteDriverFactory;
