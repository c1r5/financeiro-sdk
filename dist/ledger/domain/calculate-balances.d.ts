import type { Account } from './account';
import type { Balances } from './balances';
import type { Transaction } from './transaction';
/**
 * Saldo de cada conta ativa. Linha com `date` posterior a `today` permanece no
 * razão e não entra neste saldo. `gasto-cartao` não posta em conta bancária.
 */
export declare function calcularSaldos(accounts: Account[], transactions: Transaction[], today: string): Balances;
