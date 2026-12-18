import { type DocumentV20 } from './schema';
import type { DocumentStore } from './store';
/** Grava o documento v20 com a ordem de chave do esquema, sem espaço extra. */
export declare function writeDocument(store: DocumentStore, document: DocumentV20): Promise<void>;
export declare function serializeDocument(document: DocumentV20): string;
