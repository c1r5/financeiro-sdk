import { type DocumentV22 } from './schema';
import type { DocumentStore } from './store';
/** Grava o documento v22 com a ordem de chave do esquema, sem espaço extra. */
export declare function writeDocument(store: DocumentStore, document: DocumentV22): Promise<void>;
export declare function serializeDocument(document: DocumentV22): string;
