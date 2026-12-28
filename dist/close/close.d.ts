import type { CategoryBudget } from '../budget/consumption';
import { type Category } from '../categories/catalog';
import { type Forecast } from '../forecast/forecast';
import type { Account } from '../ledger/domain/account';
import type { Transaction, TransactionCategory } from '../ledger/domain/transaction';
import { type Recurring } from '../recurring/recurring';
/** Base do fechamento. `cash` é o padrão da issue; `all` soma caixa e cartão. */
export type CloseBasis = 'cash' | 'card' | 'all';
/** Janela do documento: mês civil ou ciclo de salário. */
export type CloseCycleKind = 'month' | 'salary';
/** Aviso do fechamento. `month_open` sai quando `asOf` ainda está no mês pedido. */
export type CloseWarning = 'month_open' | 'open_commitments';
/** Estado do fechamento: mês corrente é provisório, mês passado é fechado. */
export type CloseStatus = 'provisional' | 'closed';
export type ClosePlannedSource = 'budget' | 'recurring' | 'forecast' | 'mixed' | 'none';
export type CloseCategoryStatus = 'on' | 'under' | 'over';
export interface CloseMonthInput {
    month: string;
    cycle: CloseCycleKind;
    basis: CloseBasis;
    asOf: string;
    accounts: Account[];
    transactions: Transaction[];
    recurrings: Recurring[];
    forecasts: Forecast[];
    budgets: CategoryBudget[];
    note?: string;
    items?: boolean;
    catalog?: Category[];
}
export interface CloseCategory {
    category: TransactionCategory;
    planned: number;
    actual: number;
    variance: number;
    varianceBps: number | null;
    status: CloseCategoryStatus;
    plannedSource: ClosePlannedSource;
}
export interface CloseSubtotal {
    planned: number;
    actual: number;
}
export interface CloseSubtotals {
    cash: CloseSubtotal;
    card: CloseSubtotal;
    total: CloseSubtotal;
}
export interface CloseTransactionItem {
    id: string;
    date: string;
    amount: number;
    description: string;
    source: 'transaction' | 'recurring' | 'forecast';
    category: TransactionCategory;
}
export interface CloseCommitmentItem {
    id: string;
    date: string;
    amount: number;
    name: string;
    source: 'transaction' | 'recurring' | 'forecast';
    category: TransactionCategory;
}
export interface CloseMonth {
    month: string;
    cycle: {
        start: string;
        end: string;
    };
    basis: string;
    status: CloseStatus;
    planned: number;
    actual: number;
    variance: number;
    varianceBps: number | null;
    categories: CloseCategory[];
    subtotals: CloseSubtotals;
    note: string | null;
    openCommitments: number;
    warnings: CloseWarning[];
    transactions?: CloseTransactionItem[];
    commitments?: CloseCommitmentItem[];
}
/**
 * Fechamento mensal da RFC-014. O planejado usa o teto quando a categoria tem
 * orçamento e a base não é `card`; sem teto, soma recorrências e previsões
 * esperadas na janela. O realizado segue a base pedida, e os subtotais de
 * caixa e cartão saem sempre completos.
 *
 * Mês depois de `asOf` lança `invalid_amount`. Mês igual a `asOf` devolve
 * `status: 'provisional'` e aviso `month_open`.
 */
export declare function closeMonth(input: CloseMonthInput): CloseMonth;
