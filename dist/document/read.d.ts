import type { IdGenerator } from '../ledger/ports/id-generator';
import { type DocumentV27 } from './schema';
import type { DocumentStore } from './store';
export declare function readDocument(store: DocumentStore, ids: IdGenerator): Promise<DocumentV27 | null>;
