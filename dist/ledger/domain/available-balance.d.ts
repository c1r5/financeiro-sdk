import type { Account } from './account';
import type { Transaction } from './transaction';
/**
 * Efeito da linha no saldo disponível. Poupança fica de fora. Transferência
 * só altera esse saldo quando cruza corrente e poupança. `card-expense` não
 * altera saldo bancário.
 */
export declare function availableBalanceDelta(t: Transaction, checkingIds: Set<string>): number;
/**
 * Saldo disponível (contas corrente) logo após cada lançamento, na ordem
 * recebida. Inclui linha futura: quem chama decide o recorte.
 */
export declare function balanceAfterEach(accounts: Account[], transactionsAsc: Transaction[]): Map<string, number>;
