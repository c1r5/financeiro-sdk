import type { Account } from '../ledger/domain/account';
import type { Transaction } from '../ledger/domain/transaction';
export declare const CHECKING_A = "acc_a";
export declare const CHECKING_B = "acc_b";
export declare const CARD = "card_x";
export declare const accounts: Account[];
/** Entrada, saída, transferência entre A e B e compra no cartão, nesta ordem. */
export declare const transactions: Transaction[];
export declare const transactionsById: Record<string, Transaction>;
/**
 * Oráculo dos saldos de caixa depois de cada lançamento, segundo a regra atual
 * de `calculateBalances`: abertura, ordem por data e `createdAt`, e
 * `card-expense` sem efeito em conta bancária.
 */
export declare const expectedBalancesAfter: Record<string, Record<string, number>>;
/** Data de `today` que enxerga todos os lançamentos da fixture. */
export declare const TODAY = "2026-03-10";
