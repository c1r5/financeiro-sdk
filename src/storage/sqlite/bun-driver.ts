import { Database } from 'bun:sqlite';
import { chmodSync, existsSync } from 'node:fs';
import type { SqliteDriver, SqliteDriverFactory, SqliteRow } from './driver';

/**
 * Driver padrão sobre `bun:sqlite`. É o único arquivo do pacote que importa
 * runtime e o único liberado pela guarda de pureza.
 */
export const bunSqliteDriver: SqliteDriverFactory = (file, options) =>
	new BunSqliteDriver(file, options?.readOnly === true);

class BunSqliteDriver implements SqliteDriver {
	private readonly db: Database;
	private depth = 0;

	constructor(file: string, readOnly = false) {
		this.db = readOnly ? new Database(file, { readonly: true }) : new Database(file, { create: true });
		this.db.exec('PRAGMA busy_timeout = 5000');
		if (!readOnly) this.restrictPermissions(file);
	}

	all<T extends SqliteRow>(sql: string, params: readonly unknown[] = []): T[] {
		return this.db.query(sql).all(...(params as never[])) as T[];
	}

	run(sql: string, params: readonly unknown[] = []): void {
		this.db.query(sql).run(...(params as never[]));
	}

	exec(sql: string): void {
		this.db.exec(sql);
	}

	userVersion(): number {
		const row = this.db.query('PRAGMA user_version').get() as { user_version?: number } | null;
		return row?.user_version ?? 0;
	}

	setUserVersion(version: number): void {
		this.db.exec(`PRAGMA user_version = ${Math.trunc(version)}`);
	}

	transaction<T>(work: () => T): T {
		if (this.depth > 0) return work();
		this.db.exec('BEGIN');
		this.depth = 1;
		try {
			const result = work();
			this.db.exec('COMMIT');
			return result;
		} catch (error) {
			this.db.exec('ROLLBACK');
			throw error;
		} finally {
			this.depth = 0;
		}
	}

	close(): void {
		this.db.close();
	}

	/** O razão é dado pessoal: só o dono do processo lê o arquivo. */
	private restrictPermissions(file: string): void {
		if (file === ':memory:' || !existsSync(file)) return;
		try {
			chmodSync(file, 0o600);
		} catch {
			// Sistema de arquivos sem permissão POSIX; o banco continua utilizável.
		}
	}
}
