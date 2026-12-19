import { type DocumentV23 } from './schema';
import type { DocumentStore } from './store';
/** Grava o documento v23 com a ordem de chave do esquema, sem espaço extra. */
export declare function writeDocument(store: DocumentStore, document: DocumentV23): Promise<void>;
export declare function serializeDocument(document: DocumentV23): string;
