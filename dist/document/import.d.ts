import type { Storage } from '../storage/ports';
import type { DocumentV19 } from './schema';
/**
 * Substitui o conteúdo do banco pelo documento, numa transação. O que estava
 * no banco mas não está no documento some, então o import é uma troca inteira
 * e não uma fusão.
 *
 * Usa só as operações da porta `Storage`, então serve a qualquer estratégia.
 */
export declare function importDocument(storage: Storage, document: DocumentV19): Promise<void>;
