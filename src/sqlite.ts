/**
 * Entrada da estratégia SQLite. Importar daqui carrega `bun:sqlite`; a entrada
 * principal (`financeiro-sdk`) continua sem runtime.
 */
export {
	bunSqliteDriver,
	createStorage,
	openSqliteDatabase,
	openSqliteStorage,
	sqliteStrategy,
	SCHEMA_VERSION,
	StorageError
} from './storage/sqlite/index';
export type { SqliteConfig } from './storage/sqlite/index';
export type { SqliteDriver, SqliteDriverFactory, SqliteRow } from './storage/sqlite/driver';
export type {
	Collection,
	KeyedCollection,
	ListStore,
	SingletonStore,
	IdempotencyRecord,
	IdempotencyStore,
	SchemaMigration,
	Storage,
	StorageStrategy
} from './storage/ports';
