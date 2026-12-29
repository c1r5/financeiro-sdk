import { bunSqliteDriver } from './bun-driver';
import { assertSchemaCurrent, migrateSchema } from './schema';
import { createStorage } from './storage';
/**
 * Abre o arquivo com o esquema do SDK e a escada de migração aplicada. Devolve
 * o driver já pronto, que é a base da porta `Storage`.
 */
export async function openSqliteDatabase(config) {
    const factory = config.driver ?? bunSqliteDriver;
    const readOnly = config.readOnly === true;
    if (!readOnly && config.onBeforeMigrate)
        config.onBeforeMigrate(config.file);
    const db = factory(config.file, readOnly ? { readOnly: true } : undefined);
    try {
        if (readOnly)
            assertSchemaCurrent(db, config.migrations ?? []);
        else
            migrateSchema(db, config.migrations ?? []);
        return db;
    }
    catch (error) {
        db.close();
        throw error;
    }
}
/** Abre o arquivo e devolve a porta `Storage` pronta. */
export async function openSqliteStorage(config) {
    return createStorage(await openSqliteDatabase(config));
}
export const sqliteStrategy = {
    name: 'sqlite',
    open: openSqliteStorage
};
export { bunSqliteDriver } from './bun-driver';
export { SCHEMA_VERSION, StorageError } from './schema';
export { createStorage } from './storage';
//# sourceMappingURL=index.js.map