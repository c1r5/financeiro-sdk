import { type DocumentV24 } from './schema';
import type { DocumentStore } from './store';
/** Grava o documento v24 com a ordem de chave do esquema, sem espaço extra. */
export declare function writeDocument(store: DocumentStore, document: DocumentV24): Promise<void>;
export declare function serializeDocument(document: DocumentV24): string;
