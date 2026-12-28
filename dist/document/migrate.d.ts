import type { IdGenerator } from '../ledger/ports/id-generator';
import { type DocumentV27 } from './schema';
/**
 * Sobe o documento até a v27. Os passos 1 a 18 copiam a escada de
 * `controle-financeiro/frontend/src/lib/services/storage.service.ts` (linhas 41-417).
 * A v19 troca as chaves e os enumeradores para o inglês do SDK. A v20
 * acrescenta `settings.installments`, `forecasts[].accountId` e
 * `budgets[].updatedAt`. A v21 acrescenta `categories[].label`. A v22
 * acrescenta `rollovers[].reserveAccountId` e `rollovers[].sweeps`. A v23
 * acrescenta estado, conta padrão e metadados aos fundos. A v24 acrescenta
 * estado, vencimento e recorrência vinculada às dívidas planejadas. A v25 acrescenta
 * prazo, aporte mensal e carimbo às metas de reserva. A v26 acrescenta
 * metadados opcionais aos ativos e fotografias mensais do patrimônio. A v27
 * amplia o fechamento mensal com status, subtotais, nota, itens e campos por
 * categoria.
 *
 * IDs novos (v1 e v17) saem do `IdGenerator` no lugar de `gerarId()`.
 */
export declare function migrateDocument(raw: unknown, ids: IdGenerator): DocumentV27;
