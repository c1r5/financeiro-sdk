import { migrateDocument } from './migrate';
import { validateDocument } from './schema';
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