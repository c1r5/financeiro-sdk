/** Linha crua devolvida pelo driver. O mapeamento para o domínio é do store. */
export type SqliteRow = Record<string, unknown>;
/**
 * Driver SQLite mínimo que o SDK precisa. O driver padrão é o `bun:sqlite`,
 * em `bun-driver.ts`; quem roda em outro runtime implementa esta forma.
 *
 * Tudo é síncrono porque os drivers de SQLite disponíveis hoje (`bun:sqlite`,
 * `node:sqlite`, `better-sqlite3`) são síncronos. A porta `Storage` continua
 * assíncrona, então uma estratégia com banco de rede não muda o contrato.
 */
export interface SqliteDriver {
    all<T extends SqliteRow>(sql: string, params?: readonly unknown[]): T[];
    run(sql: string, params?: readonly unknown[]): void;
    /** Um ou mais comandos sem parâmetro e sem resultado. */
    exec(sql: string): void;
    userVersion(): number;
    setUserVersion(version: number): void;
    /**
     * Roda `work` numa transação e devolve o resultado. Chamada aninhada usa a
     * transação já aberta, então o store pode compor sem contar níveis.
     */
    transaction<T>(work: () => T): T;
    close(): void;
}
/** Opções de abertura repassadas ao driver. */
export interface SqliteDriverOptions {
    /** Abre sem criar o arquivo e recusa escrita. */
    readOnly?: boolean;
}
/** Abre o arquivo. `:memory:` é aceito. */
export type SqliteDriverFactory = (file: string, options?: SqliteDriverOptions) => SqliteDriver;
