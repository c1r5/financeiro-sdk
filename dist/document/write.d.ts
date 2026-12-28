import { type DocumentV26 } from './schema';
import type { DocumentStore } from './store';
export declare function writeDocument(store: DocumentStore, document: DocumentV26): Promise<void>;
export declare function serializeDocument(document: DocumentV26): string;
