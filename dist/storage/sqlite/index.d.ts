import type { SchemaMigration, Storage, StorageStrategy } from '../ports';
import type { SqliteDriver, SqliteDriverFactory } from './driver';
export interface SqliteConfig {
    /** Caminho do arquivo ou `:memory:`. */
    file: string;
    /** Driver alternativo. O padrão é `bun:sqlite`. */
    driver?: SqliteDriverFactory;
    /** Migrações do cliente por versão. Cada uma precisa passar de `SCHEMA_VERSION`. */
    migrations?: readonly SchemaMigration[];
    /** Chamado com o caminho antes de abrir, para o cliente copiar o arquivo. */
    onBeforeMigrate?: (file: string) => void;
    /**
     * Abre em modo somente leitura e sem migrar. Banco atrás do build falha com
     * `storage_schema_older` e o arquivo não é tocado. `onBeforeMigrate` não roda.
     */
    readOnly?: boolean;
}
/**
 * Abre o arquivo com o esquema do SDK e a escada de migração aplicada. Devolve
 * o driver já pronto, que é a base da porta `Storage`.
 */
export declare function openSqliteDatabase(config: SqliteConfig): Promise<SqliteDriver>;
/** Abre o arquivo e devolve a porta `Storage` pronta. */
export declare function openSqliteStorage(config: SqliteConfig): Promise<Storage>;
export declare const sqliteStrategy: StorageStrategy<SqliteConfig>;
export { bunSqliteDriver } from './bun-driver';
export type { SqliteDriver, SqliteDriverFactory, SqliteDriverOptions, SqliteRow } from './driver';
export { SCHEMA_VERSION, StorageError } from './schema';
export { createStorage } from './storage';
