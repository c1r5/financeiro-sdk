import { type DocumentV25 } from './schema';
import type { DocumentStore } from './store';
export declare function writeDocument(store: DocumentStore, document: DocumentV25): Promise<void>;
export declare function serializeDocument(document: DocumentV25): string;
