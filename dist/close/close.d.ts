import { type CategoryBudget } from '../budget/consumption';
import type { Forecast } from '../forecast/forecast';
import type { Account } from '../ledger/domain/account';
import type { Transaction } from '../ledger/domain/transaction';
import type { Recurring } from '../recurring/recurring';
/** Base do fechamento. `cash` é o padrão da issue; `all` soma caixa e cartão. */
export type CloseBasis = 'cash' | 'card' | 'all';
/** Janela do documento: mês civil ou ciclo de salário. */
export type CloseCycleKind = 'month' | 'salary';
/** Aviso do fechamento. `month_open` sai quando `asOf` ainda está no mês pedido. */
export type CloseWarning = 'month_open';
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
}
export interface CloseCategory {
    category: string;
    planned: number;
    actual: number;
    variance: number;
}
export interface CloseMonth {
    month: string;
    cycle: {
        start: string;
        end: string;
    };
    basis: string;
    planned: number;
    actual: number;
    variance: number;
    varianceBps: number | null;
    categories: CloseCategory[];
    openCommitments: number;
    warnings: CloseWarning[];
}
/**
 * Documento de fechamento: teto contra realizado, por categoria. A mesma
 * entrada devolve a mesma saída; o carimbo `closedAt` fica no cliente.
 *
 * `cash` usa a coleta da faixa sem cartão. `card` soma só `card-expense` pela
 * data da compra na janela. `all` soma os dois. `invoice-payment` e `transfer`
 * não entram em nenhuma base.
 *
 * Mês depois de `asOf` lança `invalid_amount`. Mês igual a `asOf` avisa
 * `month_open`.
 */
export declare function closeMonth(input: CloseMonthInput): CloseMonth;
