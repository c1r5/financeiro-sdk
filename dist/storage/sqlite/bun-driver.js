import { Database } from 'bun:sqlite';
import { chmodSync, existsSync } from 'node:fs';
/**
 * Driver padrão sobre `bun:sqlite`. É o único arquivo do pacote que importa
 * runtime e o único liberado pela guarda de pureza.
 */
export const bunSqliteDriver = (file, options) => new BunSqliteDriver(file, options?.readOnly === true);
class BunSqliteDriver {
    db;
    depth = 0;
    constructor(file, readOnly = false) {
        this.db = readOnly ? new Database(file, { readonly: true }) : new Database(file, { create: true });
        this.db.exec('PRAGMA busy_timeout = 5000');
        if (!readOnly)
            this.restrictPermissions(file);
    }
    all(sql, params = []) {
        return this.db.query(sql).all(...params);
    }
    run(sql, params = []) {
        this.db.query(sql).run(...params);
    }
    exec(sql) {
        this.db.exec(sql);
    }
    userVersion() {
        const row = this.db.query('PRAGMA user_version').get();
        return row?.user_version ?? 0;
    }
    setUserVersion(version) {
        this.db.exec(`PRAGMA user_version = ${Math.trunc(version)}`);
    }
    transaction(work) {
        if (this.depth > 0)
            return work();
        this.db.exec('BEGIN');
        this.depth = 1;
        try {
            const result = work();
            this.db.exec('COMMIT');
            return result;
        }
        catch (error) {
            this.db.exec('ROLLBACK');
            throw error;
        }
        finally {
            this.depth = 0;
        }
    }
    close() {
        this.db.close();
    }
    /** O razão é dado pessoal: só o dono do processo lê o arquivo. */
    restrictPermissions(file) {
        if (file === ':memory:' || !existsSync(file))
            return;
        try {
            chmodSync(file, 0o600);
        }
        catch {
            // Sistema de arquivos sem permissão POSIX; o banco continua utilizável.
        }
    }
}
//# sourceMappingURL=bun-driver.js.map