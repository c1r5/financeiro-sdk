export type TransactionType = 'income' | 'expense' | 'transfer' | 'invoice-payment' | 'card-expense';
/** Identificador de categoria. O catálogo em vigor é dado, não este tipo. */
export type TransactionCategory = string;
export interface Installment {
    current: number;
    total: number;
}
/** Linha do razão. O valor é a magnitude em centavos, sempre não negativa. */
export interface Transaction {
    id: string;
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
    createdAt: string;
}
