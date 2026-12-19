import { type DocumentV25 } from './schema';
import type { DocumentStore } from './store';
/** Grava o documento v25 com a ordem de chave do esquema, sem espaço extra. */
export declare function writeDocument(store: DocumentStore, document: DocumentV25): Promise<void>;
export declare function serializeDocument(document: DocumentV25): string;
