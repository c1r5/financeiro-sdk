import { DOCUMENT_SCHEMA } from './schema';
/** Grava o documento v19 com a ordem de chave do esquema, sem espaço extra. */
export async function writeDocument(store, document) {
    await store.write(serializeDocument(document));
}
export function serializeDocument(document) {
    return JSON.stringify(serializeNode(document, DOCUMENT_SCHEMA));
}
function serializeNode(value, node) {
    if (value === undefined)
        return undefined;
    if (node.kind === 'object')
        return serializeObject(value, node.fields ?? []);
    if (node.kind === 'array') {
        if (!Array.isArray(value))
            return [];
        const items = node.items;
        if (!items)
            return [];
        return value.map((item) => serializeNode(item, items));
    }
    if (node.kind === 'record') {
        if (typeof value !== 'object' || value === null || Array.isArray(value))
            return {};
        const keys = sortedRecordKeys(value);
        const out = {};
        const values = node.recordValues;
        for (const key of keys) {
            const child = value[key];
            if (child === undefined)
                continue;
            out[key] = values ? serializeNode(child, values) : child;
        }
        return out;
    }
    return value;
}
function serializeObject(value, fields) {
    const source = typeof value === 'object' && value !== null ? value : {};
    const out = {};
    for (const field of fields) {
        const child = source[field.name];
        if (child === undefined)
            continue;
        const serialized = serializeNode(child, field.schema);
        if (serialized === undefined)
            continue;
        out[field.name] = serialized;
    }
    return out;
}
function sortedRecordKeys(record) {
    const keys = [];
    for (const key in record) {
        if (Object.prototype.hasOwnProperty.call(record, key))
            keys.push(key);
    }
    keys.sort((left, right) => (left < right ? -1 : left > right ? 1 : 0));
    return keys;
}
//# sourceMappingURL=write.js.map