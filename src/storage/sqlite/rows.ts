import type { SqliteDriver, SqliteRow } from './driver';

/**
 * Leitura de JSON em coluna de texto. O banco grava mapa e lista como JSON
 * compacto, então o valor volta igual ao que foi salvo.
 */
export function readJson<T>(value: unknown, fallback: T): T {
	if (typeof value !== 'string' || value.length === 0) return fallback;
	return JSON.parse(value) as T;
}

export function writeJson(value: unknown): string {
	return JSON.stringify(value ?? null);
}

export function readText(value: unknown, fallback = ''): string {
	return typeof value === 'string' ? value : fallback;
}

export function readOptionalText(value: unknown): string | undefined {
	return typeof value === 'string' && value.length > 0 ? value : undefined;
}

export function readNumber(value: unknown, fallback = 0): number {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function readOptionalNumber(value: unknown): number | undefined {
	return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

export function readBoolean(value: unknown, fallback = false): boolean {
	if (typeof value === 'boolean') return value;
	if (typeof value === 'number') return value !== 0;
	return fallback;
}

/** `1`/`0` para as colunas booleanas do SQLite. */
export function bit(value: boolean): number {
	return value ? 1 : 0;
}

/** Campo opcional: `undefined` vira `null` na coluna. */
export function nullable<T>(value: T | undefined | null): T | null {
	return value ?? null;
}

/**
 * Executa `work` numa transação. Chamada aninhada usa a transação externa, e
 * a porta `Storage` repassa essa mesma regra ao cliente.
 */
export function inTransaction<T>(db: SqliteDriver, work: () => T): T {
	return db.transaction(work);
}

/** Linha de tabela: o driver devolve `Record<string, unknown>`. */
export type Row = SqliteRow;
