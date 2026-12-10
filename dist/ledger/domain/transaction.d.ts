export type TransactionType = 'income' | 'expense' | 'transfer' | 'invoice-payment' | 'card-expense';
export type TransactionCategory = 'salary' | 'freelance' | 'earnings' | 'food' | 'groceries' | 'pharmacy' | 'transport' | 'health' | 'leisure' | 'education' | 'housing' | 'utilities' | 'subscriptions' | 'investment' | 'savings' | 'transfer' | 'credit-card' | 'debt' | 'taxes' | 'other';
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
