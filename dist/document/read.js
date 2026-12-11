import { migrateDocument } from './migrate';
import { validateDocument } from './schema';
/** Lê o texto do store, sobe até a v19 e confere as chaves do esquema. */
export async function readDocument(store, ids) {
    const text = await store.read();
    if (text === null)
        return null;
    const document = migrateDocument(JSON.parse(text), ids);
    if (!validateDocument(document))
        return null;
    return document;
}
//# sourceMappingURL=read.js.map