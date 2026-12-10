import type { Card } from '../card/card';
import type { IncomeSplit } from '../settings/settings';
import type { Account } from '../ledger/domain/account';
import type { AccountBalance } from '../ledger/domain/balances';
import type { Transaction } from '../ledger/domain/transaction';
import { type Forecast } from '../forecast/forecast';
import { type Recurring } from '../recurring/recurring';
export type DebtUsageSource = 'forecast' | 'recurring' | 'transaction' | 'invoice';
export type DebtLineRef = {
    type: 'recurring';
    recurring: Recurring;
    monthRef: string;
    paymentTransactionId?: string;
} | {
    type: 'simulation';
    item: Forecast;
    occurrenceDate: string;
} | {
    type: 'invoice';
    cardId: string;
    invoiceReference: string;
    amount: number;
    dueDate: string;
};
export interface DebtLine {
    id: string;
    description: string;
    amount: number;
    date: string;
    source: DebtUsageSource;
    actionable: boolean;
    ref: DebtLineRef | null;
}
export interface DebtCostHorizon {
    months: number;
    debtCost: number;
    bucketAccumulated: number;
    excess: number;
}
export interface DebtUsage {
    toPay: DebtLine[];
    paid: DebtLine[];
    totalToPay: number;
    totalPaid: number;
}
export interface SplitResult {
    totalIncome: number;
    general: number;
    debts: number;
    reserve: number;
}
export declare function calcularDivisao(params: {
    recurrings: Recurring[];
    forecasts: Forecast[];
    month: number;
    year: number;
    split: IncomeSplit;
}): SplitResult;
export declare function calcularUsoDividas(params: {
    recurrings: Recurring[];
    transactions: Transaction[];
    forecasts: Forecast[];
    cards: Card[];
    month: number;
    year: number;
    today: string;
}): DebtUsage;
export declare function projetarCustoDividas(params: {
    recurrings: Recurring[];
    forecasts: Forecast[];
    split: IncomeSplit;
    month: number;
    year: number;
    horizons?: number[];
}): DebtCostHorizon[];
export declare function calcularReservaAcumulada(accounts: Account[], balances: AccountBalance[]): number;
export declare function calcularEntradasProjetadas(transactions: Transaction[], month: number, year: number): number;
