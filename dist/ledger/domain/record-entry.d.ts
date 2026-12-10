import type { TransactionCategory, Installment, TransactionType, Transaction } from './transaction';
export interface NewEntry {
    id: string;
    createdAt: string;
    date: string;
    description: string;
    type: TransactionType;
    amount: number;
    category: TransactionCategory;
    accountId: string;
    destinationAccountId?: string;
    cardId?: string;
    invoiceReference?: string;
    installment?: Installment;
    installmentGroupId?: string;
}
export declare function registrarLinha(params: NewEntry): Transaction;
