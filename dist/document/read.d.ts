import type { IdGenerator } from '../ledger/ports/id-generator';
import { type DocumentV25 } from './schema';
import type { DocumentStore } from './store';
/** Lê o texto do store, sobe até a v25 e confere as chaves do esquema. */
export declare function readDocument(store: DocumentStore, ids: IdGenerator): Promise<DocumentV25 | null>;
