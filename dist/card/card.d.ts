import type { Category } from '../categories/catalog';
import type { TransactionCategory, Transaction } from '../ledger/domain/transaction';
export declare const CURRENT_INVOICE_ADJUSTMENT_DESCRIPTION = "Saldo inicial da fatura";
export declare const BASE_INVOICE_VALUE_DESCRIPTION = "Valor base da fatura";
export interface Card {
    id: string;
    name: string;
    limit: number;
    closingDay: number;
    dueDay: number;
    color: string;
    active: boolean;
    createdAt: string;
}
export interface Invoice {
    cardId: string;
    reference: string;
    expenses: Transaction[];
    payments: Transaction[];
    totalExpenses: number;
    totalPayments: number;
    balance: number;
    closed: boolean;
    dueDate: string;
    expectedAmount?: number;
}
export interface CardSummary {
    card: Card;
    usedLimit: number;
    availableLimit: number;
    currentInvoice: Invoice;
    invoices: Invoice[];
}
export interface NewCard {
    id: string;
    createdAt: string;
    name: string;
    limit: number;
    closingDay: number;
    dueDay: number;
    color: string;
}
export declare function createCard(input: NewCard): Card;
export declare function invoiceReferenceFor(date: string, card: Card): string;
export declare function advanceReference(reference: string, months: number): string;
export declare function nextReference(reference: string): string;
export declare function currentReference(card: Card, today: string): string;
export declare function listReferences(today: string): string[];
/**
 * Vencimento no mês da referência, ou no seguinte quando o dia de vencimento
 * não passa do fechamento. Dia maior que o mês cai no último dia desse mês.
 */
export declare function dueDateFor(card: Card, reference: string): string;
export declare function registerPurchase(input: {
    id: string;
    createdAt: string;
    card: Card;
    date: string;
    description: string;
    amount: number;
    category: TransactionCategory;
    catalog?: Category[];
}): Transaction;
export declare function registerInstallmentPurchase(input: {
    groupId: string;
    ids: string[];
    createdAt: string;
    card: Card;
    date: string;
    description: string;
    totalAmount: number;
    totalInstallments: number;
    category: TransactionCategory;
    catalog?: Category[];
}): Transaction[];
export declare function registerOngoingInstallments(input: {
    groupId: string;
    ids: string[];
    createdAt: string;
    today: string;
    card: Card;
    description: string;
    installmentAmount: number;
    category: TransactionCategory;
    remainingInstallments: number;
    totalInstallments?: number;
    baseReference?: string;
    catalog?: Category[];
}): Transaction[];
export declare function payInvoice(input: {
    id: string;
    createdAt: string;
    card: Card;
    accountId: string;
    date: string;
    amount: number;
    invoiceReference: string;
}): Transaction;
export declare function findBaseValue(cardId: string, transactions: Transaction[], reference: string): Transaction | undefined;
export declare function createBaseValue(input: {
    id: string;
    createdAt: string;
    card: Card;
    reference: string;
    amount: number;
}): Transaction;
export declare function findCurrentInvoiceAdjustment(card: Card, transactions: Transaction[], today: string): Transaction | undefined;
export declare function createCurrentInvoiceAdjustment(input: {
    id: string;
    createdAt: string;
    today: string;
    card: Card;
    amount: number;
}): Transaction;
/**
 * Limite comprometido: soma dos saldos de todas as faturas com lançamento,
 * nunca negativa. Parcelas futuras entram enquanto não houver pagamento, como
 * em `generateSummary`. Não olha o fechamento, então não precisa de `today`.
 */
export declare function usedLimitFor(card: Card, transactions: Transaction[]): number;
/** No dia de fechamento a fatura já está fechada: `hoje >= data de fechamento`. */
export declare function generateInvoice(card: Card, transactions: Transaction[], reference: string, today: string): Invoice;
export declare function generateSummary(card: Card, transactions: Transaction[], today: string): CardSummary;
