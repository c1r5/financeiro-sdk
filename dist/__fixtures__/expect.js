/**
 * Comparação estrutural para fixtures, sem depender de framework de teste.
 * `expectEqual` lança com o caminho do primeiro nível divergente de cada campo.
 */
function show(value) {
    const json = JSON.stringify(value);
    return json === undefined ? String(value) : json;
}
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function collect(actual, expected, path, diffs) {
    if (Object.is(actual, expected))
        return;
    if (Array.isArray(actual) && Array.isArray(expected)) {
        if (actual.length !== expected.length) {
            diffs.push(`${path}.length: esperado ${expected.length}, recebido ${actual.length}`);
        }
        const length = Math.max(actual.length, expected.length);
        for (let index = 0; index < length; index++) {
            const field = `${path}[${index}]`;
            if (index >= expected.length) {
                diffs.push(`${field}: elemento extra no recebido ${show(actual[index])}`);
            }
            else if (index >= actual.length) {
                diffs.push(`${field}: esperado ${show(expected[index])}, ausente no recebido`);
            }
            else {
                collect(actual[index], expected[index], field, diffs);
            }
        }
        return;
    }
    if (isRecord(actual) && isRecord(expected)) {
        for (const key of new Set([...Object.keys(expected), ...Object.keys(actual)])) {
            const field = path === '' ? key : `${path}.${key}`;
            if (!(key in actual)) {
                diffs.push(`${field}: esperado ${show(expected[key])}, ausente no recebido`);
            }
            else if (!(key in expected)) {
                diffs.push(`${field}: recebido ${show(actual[key])}, ausente no esperado`);
            }
            else {
                collect(actual[key], expected[key], field, diffs);
            }
        }
        return;
    }
    diffs.push(`${path || 'valor'}: esperado ${show(expected)}, recebido ${show(actual)}`);
}
export function expectEqual(actual, expected, label) {
    const diffs = [];
    collect(actual, expected, '', diffs);
    if (diffs.length === 0)
        return;
    const detail = diffs.map((diff) => `  - ${diff}`).join('\n');
    throw new Error(`${label}: valores diferentes\n${detail}\n  esperado: ${show(expected)}\n  recebido: ${show(actual)}`);
}
//# sourceMappingURL=expect.js.map