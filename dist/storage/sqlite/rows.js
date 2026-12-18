/**
 * Leitura de JSON em coluna de texto. O banco grava mapa e lista como JSON
 * compacto, então o valor volta igual ao que foi salvo.
 */
export function readJson(value, fallback) {
    if (typeof value !== 'string' || value.length === 0)
        return fallback;
    return JSON.parse(value);
}
export function writeJson(value) {
    return JSON.stringify(value ?? null);
}
export function readText(value, fallback = '') {
    return typeof value === 'string' ? value : fallback;
}
export function readOptionalText(value) {
    return typeof value === 'string' && value.length > 0 ? value : undefined;
}
export function readNumber(value, fallback = 0) {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
export function readOptionalNumber(value) {
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}
export function readBoolean(value, fallback = false) {
    if (typeof value === 'boolean')
        return value;
    if (typeof value === 'number')
        return value !== 0;
    return fallback;
}
/** `1`/`0` para as colunas booleanas do SQLite. */
export function bit(value) {
    return value ? 1 : 0;
}
/** Campo opcional: `undefined` vira `null` na coluna. */
export function nullable(value) {
    return value ?? null;
}
/**
 * Executa `work` numa transação. Chamada aninhada usa a transação externa, e
 * a porta `Storage` repassa essa mesma regra ao cliente.
 */
export function inTransaction(db, work) {
    return db.transaction(work);
}
//# sourceMappingURL=rows.js.map