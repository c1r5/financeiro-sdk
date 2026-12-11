import { type DocumentV19 } from './schema';
import type { DocumentStore } from './store';
/** Grava o documento v19 com a ordem de chave do esquema, sem espaço extra. */
export declare function writeDocument(store: DocumentStore, document: DocumentV19): Promise<void>;
export declare function serializeDocument(document: DocumentV19): string;
