import { type DocumentV21 } from './schema';
import type { DocumentStore } from './store';
/** Grava o documento v21 com a ordem de chave do esquema, sem espaço extra. */
export declare function writeDocument(store: DocumentStore, document: DocumentV21): Promise<void>;
export declare function serializeDocument(document: DocumentV21): string;
