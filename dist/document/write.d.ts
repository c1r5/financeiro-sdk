import { type DocumentV27 } from './schema';
import type { DocumentStore } from './store';
export declare function writeDocument(store: DocumentStore, document: DocumentV27): Promise<void>;
export declare function serializeDocument(document: DocumentV27): string;
