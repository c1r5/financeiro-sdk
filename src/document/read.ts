import type { IdGenerator } from '../ledger/ports/id-generator';
import { migrateDocument } from './migrate';
import { validateDocument, type DocumentV20 } from './schema';
import type { DocumentStore } from './store';

/** Lê o texto do store, sobe até a v20 e confere as chaves do esquema. */
export async function readDocument(
	store: DocumentStore,
	ids: IdGenerator
): Promise<DocumentV20 | null> {
	const text = await store.read();
	if (text === null) return null;
	const document = migrateDocument(JSON.parse(text) as unknown, ids);
	if (!validateDocument(document)) return null;
	return document;
}
