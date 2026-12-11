import type { TransactionCategory, Transaction } from '../ledger/domain/transaction';
export interface Recurring {
    id: string;
    name: string;
    category: TransactionCategory;
    type: 'income' | 'expense';
    expectedAmount: number;
    dueDay: number;
    startsOn: string;
    endsOn?: string;
    accountId: string;
    cardId?: string;
    active: boolean;
    removedAt?: string;
    statusByMonth: Record<string, 'scheduled' | 'paid'>;
    paymentsByMonth?: Record<string, string>;
    paidOnByMonth?: Record<string, string>;
    paidAmountByMonth?: Record<string, number>;
    createdAt: string;
}
export declare function createRecurring(input: {
    id: string;
    createdAt: string;
    name: string;
    category: TransactionCategory;
    type: 'income' | 'expense';
    expectedAmount: number;
    dueDay: number;
    startsOn: string;
    endsOn?: string;
    accountId: string;
    cardId?: string;
}): Recurring;
export declare function statusInMonth(recurring: Recurring, monthRef: string): 'scheduled' | 'paid';
export declare function markPaid(recurring: Recurring, monthRef: string, transactionId: string, paidOn: string, amount: number, today: string): Recurring;
export declare function markScheduled(recurring: Recurring, monthRef: string): Recurring;
export { dayExistsInMonth, occurrenceDate, appliesInMonth } from './occurrence';
export declare function pendingInMonth(recurrings: Recurring[], monthRef: string): Recurring[];
export declare function unlinkPayment(recurrings: Recurring[], transactionId: string): Recurring[];
/**
 * Mês já `paid` sem ponteiro ganha o id quando existe exatamente uma linha
 * compatível. Zero ou mais de um candidato deixa o mês sem ponteiro.
 */
export declare function linkUniquePayments(recurrings: Recurring[], transactions: Transaction[]): Recurring[];
