import type { Account } from './account';
import type { Transaction } from './transaction';
/**
 * Efeito da linha no saldo disponível como número, com `0` para a linha que não
 * mexe no caixa. É a mesma regra de `balanceAfterEach`, vista sem o `null`.
 */
export declare function availableBalanceDelta(t: Transaction, checkingIds: Set<string>): number;
/**
 * Saldo do caixa logo após cada lançamento, na ordem recebida, com `null` para
 * a linha que não mexe no caixa. Inclui linha futura: quem chama decide o
 * recorte. A ordem é contrato de quem chama: `createdAt ASC, id ASC`.
 */
export declare function balanceAfterEach(accounts: Account[], transactionsAsc: Transaction[]): Map<string, number | null>;
