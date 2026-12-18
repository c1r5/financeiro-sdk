import type { SqliteDriver, SqliteRow } from './driver';
/**
 * Leitura de JSON em coluna de texto. O banco grava mapa e lista como JSON
 * compacto, então o valor volta igual ao que foi salvo.
 */
export declare function readJson<T>(value: unknown, fallback: T): T;
export declare function writeJson(value: unknown): string;
export declare function readText(value: unknown, fallback?: string): string;
export declare function readOptionalText(value: unknown): string | undefined;
export declare function readNumber(value: unknown, fallback?: number): number;
export declare function readOptionalNumber(value: unknown): number | undefined;
export declare function readBoolean(value: unknown, fallback?: boolean): boolean;
/** `1`/`0` para as colunas booleanas do SQLite. */
export declare function bit(value: boolean): number;
/** Campo opcional: `undefined` vira `null` na coluna. */
export declare function nullable<T>(value: T | undefined | null): T | null;
/**
 * Executa `work` numa transação. Chamada aninhada usa a transação externa, e
 * a porta `Storage` repassa essa mesma regra ao cliente.
 */
export declare function inTransaction<T>(db: SqliteDriver, work: () => T): T;
/** Linha de tabela: o driver devolve `Record<string, unknown>`. */
export type Row = SqliteRow;
