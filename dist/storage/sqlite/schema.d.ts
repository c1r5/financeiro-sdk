import type { SchemaMigration } from '../ports';
import type { SqliteDriver } from './driver';
/**
 * Versão do esquema do SDK. Sobe só quando a escada muda uma tabela existente
 * ou reescreve dados. Tabela nova em `CREATE TABLE IF NOT EXISTS` também entra
 * numa versão, para o banco antigo saber que precisa da tabela.
 */
export declare const SCHEMA_VERSION = 6;
/** Falha de armazenamento. Não é erro de domínio: o dado não chegou ao banco. */
export declare class StorageError extends Error {
    readonly code: string;
    constructor(code: string, detail?: string);
}
/**
 * Cria o que falta e sobe o banco até a última versão conhecida. Um arquivo
 * vazio e um banco do CLI chegam os dois ao topo; o que distingue é o estado
 * das tabelas, conferido a cada passo.
 */
export declare function migrateSchema(db: SqliteDriver, clientMigrations?: readonly SchemaMigration[]): void;
