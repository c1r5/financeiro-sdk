import type { SchemaMigration } from '../ports';
import { bunSqliteDriver } from './bun-driver';
import type { SqliteDriver, SqliteDriverFactory } from './driver';
import { migrateSchema } from './schema';

export interface SqliteConfig {
	/** Caminho do arquivo ou `:memory:`. */
	file: string;
	/** Driver alternativo. O padrão é `bun:sqlite`. */
	driver?: SqliteDriverFactory;
	/** Migrações do cliente por versão. Cada uma precisa passar de `SCHEMA_VERSION`. */
	migrations?: readonly SchemaMigration[];
	/** Chamado com o caminho antes de abrir, para o cliente copiar o arquivo. */
	onBeforeMigrate?: (file: string) => void;
}

/**
 * Abre o arquivo com o esquema do SDK e a escada de migração aplicada. Devolve
 * o driver já pronto, que é a base da porta `Storage`.
 */
export async function openSqliteDatabase(config: SqliteConfig): Promise<SqliteDriver> {
	const factory = config.driver ?? bunSqliteDriver;
	if (config.onBeforeMigrate) config.onBeforeMigrate(config.file);

	const db = factory(config.file);
	try {
		migrateSchema(db, config.migrations ?? []);
		return db;
	} catch (error) {
		db.close();
		throw error;
	}
}

export { bunSqliteDriver } from './bun-driver';
export type { SqliteDriver, SqliteDriverFactory, SqliteRow } from './driver';
export { SCHEMA_VERSION, StorageError } from './schema';
