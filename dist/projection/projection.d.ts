import type { Card } from '../card/card';
import type { Account } from '../ledger/domain/account';
import type { Transaction } from '../ledger/domain/transaction';
import { type Forecast } from '../forecast/forecast';
import { type Recurring } from '../recurring/recurring';
export declare const DEFAULT_DAILY_WINDOW = 60;
export declare const NEXT_INCOME_HORIZON_DAYS = 62;
export interface ProjectionEvent {
    name: string;
    amount: number;
    type: 'income' | 'expense';
    simulated?: boolean;
}
export interface ProjectedDay {
    date: string;
    projectedBalance: number;
    events: ProjectionEvent[];
}
export interface NextIncomeEvent {
    date: string;
    name: string;
    amount: number;
}
export interface CrunchDate {
    date: string | null;
    comfortableDays: number | null;
    dailyReductionNeeded: number;
}
export interface InvoiceEvent {
    date: string;
    name: string;
    amount: number;
    cardId: string;
    invoiceReference: string;
}
export declare function projectBalance(params: {
    currentBalance: number;
    transactions: Transaction[];
    accounts: Account[];
    startsOn: string;
    horizonDays: number;
    recurrings?: Recurring[];
    cards?: Card[];
    forecasts?: Forecast[];
    retroactiveDays?: number;
}): ProjectedDay[];
export declare function invoiceEvents(params: {
    cards: Card[];
    transactions: Transaction[];
    today: string;
    endDateStr?: string;
}): InvoiceEvent[];
export declare function dailySpendAvailable(days: ProjectedDay[], safetyMargin?: number): number[];
export declare function sustainableDailyLimit(days: ProjectedDay[], nextIncomeIndex: number, safetyMargin: number): number;
export declare function crunchDate(params: {
    days: ProjectedDay[];
    nextIncomeIndex: number;
    currentPace: number;
    dailyLimit: number;
    safetyMargin: number;
}): CrunchDate;
export declare function applyHypotheticalSpend(days: ProjectedDay[], amount: number, startIndex?: number): ProjectedDay[];
export declare function summarizeFlow(days: ProjectedDay[]): {
    income: number;
    expense: number;
};
export declare function dailySpendLimit(income: number, expense: number, daysInMonth: number): number;
export declare function nextRelevantIncome(days: ProjectedDay[]): NextIncomeEvent | null;
export declare function availableBalanceUntil(days: ProjectedDay[], date: string): number;
export declare function realFlowOnDay(params: {
    transactions: Transaction[];
    accounts: Account[];
    date: string;
}): {
    income: number;
    expense: number;
};
export declare function averageDailyOneOffSpend(params: {
    transactions: Transaction[];
    accounts: Account[];
    recurrings: Recurring[];
    endsOn: string;
    windowDays: number;
}): number;
