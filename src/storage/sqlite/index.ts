import type { SchemaMigration, Storage, StorageStrategy } from '../ports';
import { bunSqliteDriver } from './bun-driver';
import type { SqliteDriver, SqliteDriverFactory } from './driver';
import { assertSchemaCurrent, migrateSchema } from './schema';
import { createStorage } from './storage';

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
export async function openSqliteDatabase(config: SqliteConfig): Promise<SqliteDriver> {
	const factory = config.driver ?? bunSqliteDriver;
	const readOnly = config.readOnly === true;
	if (!readOnly && config.onBeforeMigrate) config.onBeforeMigrate(config.file);

	const db = factory(config.file, readOnly ? { readOnly: true } : undefined);
	try {
		if (readOnly) assertSchemaCurrent(db, config.migrations ?? []);
		else migrateSchema(db, config.migrations ?? []);
		return db;
	} catch (error) {
		db.close();
		throw error;
	}
}

/** Abre o arquivo e devolve a porta `Storage` pronta. */
export async function openSqliteStorage(config: SqliteConfig): Promise<Storage> {
	return createStorage(await openSqliteDatabase(config));
}

export const sqliteStrategy: StorageStrategy<SqliteConfig> = {
	name: 'sqlite',
	open: openSqliteStorage
};

export { bunSqliteDriver } from './bun-driver';
export type { SqliteDriver, SqliteDriverFactory, SqliteDriverOptions, SqliteRow } from './driver';
export { SCHEMA_VERSION, StorageError } from './schema';
export { createStorage } from './storage';
