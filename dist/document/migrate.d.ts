import type { IdGenerator } from '../ledger/ports/id-generator';
import { type DocumentV19 } from './schema';
/**
 * Sobe o documento até a v19. Os passos 1 a 18 copiam a escada de
 * `controle-financeiro/frontend/src/lib/services/storage.service.ts` (linhas 41-417).
 * A v19 troca as chaves e os enumeradores para o inglês do SDK.
 *
 * IDs novos (v1 e v17) saem do `IdGenerator` no lugar de `gerarId()`.
 */
export declare function migrateDocument(raw: unknown, ids: IdGenerator): DocumentV19;
