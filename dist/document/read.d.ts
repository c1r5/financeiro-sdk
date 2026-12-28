import type { IdGenerator } from '../ledger/ports/id-generator';
import { type DocumentV26 } from './schema';
import type { DocumentStore } from './store';
export declare function readDocument(store: DocumentStore, ids: IdGenerator): Promise<DocumentV26 | null>;
