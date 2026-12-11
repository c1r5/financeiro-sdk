import type { Card } from '../card/card';
import { type Category } from '../categories/catalog';
import { type Cycle } from '../cycle/resolve';
import type { Forecast } from '../forecast/forecast';
import type { Account } from '../ledger/domain/account';
import type { Transaction, TransactionCategory } from '../ledger/domain/transaction';
import { type Recurring } from '../recurring/recurring';
import { type SpendingBasis } from './basis';
export type BandItemSource = 'transaction' | 'recurring' | 'forecast';
export interface BandExpense {
    date: string;
    description: string;
    amount: number;
    category: TransactionCategory;
    source: BandItemSource;
    id: string;
}
export interface BandCommitment {
    date: string;
    name: string;
    amount: number;
    category: TransactionCategory;
    source: BandItemSource;
    id: string;
}
/**
 * Tudo o que a faixa lê. `accounts` e `cards` entram porque o mesmo input
 * alimenta o resto do ciclo (dívida, reserva e fatura); a faixa em si só olha
 * lançamentos, recorrências, previsões e a janela do cartão.
 */
export interface BandInput {
    accounts: Account[];
    transactions: Transaction[];
    recurrings: Recurring[];
    forecasts: Forecast[];
    cards: Card[];
    cycle: Cycle;
    basis: SpendingBasis;
    asOf: string;
    catalog?: Category[];
}
/**
 * Gasto já realizado dentro do ciclo, na base pedida. `cash` conta só o que
 * saiu da conta; `cash+card` soma a compra do cartão pela competência do ciclo,
 * nunca pelo pagamento da fatura. `missingPayment` marca a recorrência dada
 * como paga sem o lançamento vinculado: o valor esperado entra no realizado.
 */
export declare function collectRealized(input: BandInput): {
    total: number;
    expenses: BandExpense[];
    missingPayment: boolean;
};
/**
 * O que ainda vai sair dentro do ciclo: recorrência e previsão pendentes,
 * lançamento futuro e compra de cartão depois da data de corte. O pagamento de
 * fatura não entra em nenhuma das duas listas.
 */
export declare function collectCommitted(input: BandInput): {
    total: number;
    commitments: BandCommitment[];
};
