import type { Account } from './account';
import type { Transaction } from './transaction';
/**
 * Efeito da linha no saldo disponível como número, com `0` para a linha que não
 * mexe no caixa. É o delta agregado das contas correntes, não o saldo por
 * conta de `balanceAfterEach`.
 */
export declare function availableBalanceDelta(t: Transaction, checkingIds: Set<string>): number;
/**
 * Saldo de cada conta logo após cada lançamento, na ordem recebida. Todas as
 * contas entram com o `openingBalance`, inclusive poupança e inativas; conta
 * ausente começa em 0. `card-expense` devolve `null` e não altera saldo.
 * Transferência devolve o saldo da origem após o débito e credita o destino
 * para as linhas seguintes. Inclui linha futura: quem chama decide o recorte.
 * A ordem é contrato de quem chama: `createdAt ASC, id ASC`.
 */
export declare function balanceAfterEach(accounts: Account[], transactionsAsc: Transaction[]): Map<string, number | null>;
