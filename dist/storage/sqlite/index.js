import { bunSqliteDriver } from './bun-driver';
import { migrateSchema } from './schema';
/**
 * Abre o arquivo com o esquema do SDK e a escada de migração aplicada. Devolve
 * o driver já pronto, que é a base da porta `Storage`.
 */
export async function openSqliteDatabase(config) {
    const factory = config.driver ?? bunSqliteDriver;
    if (config.onBeforeMigrate)
        config.onBeforeMigrate(config.file);
    const db = factory(config.file);
    try {
        migrateSchema(db, config.migrations ?? []);
        return db;
    }
    catch (error) {
        db.close();
        throw error;
    }
}
export { bunSqliteDriver } from './bun-driver';
export { SCHEMA_VERSION, StorageError } from './schema';
//# sourceMappingURL=index.js.map