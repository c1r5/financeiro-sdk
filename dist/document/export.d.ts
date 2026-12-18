import type { Storage } from '../storage/ports';
import { type DocumentV20 } from './schema';
/**
 * Fotografia portátil do banco no formato v20. As tabelas ficam com o estado
 * vivo; o documento é o que sai do processo, em arquivo ou `localStorage`, e
 * volta por `importDocument`.
 *
 * A leitura segue a ordem do esquema, para o texto sair igual ao que
 * `serializeDocument` produz.
 */
export declare function exportDocument(storage: Storage): Promise<DocumentV20>;
