export type AccountType = 'checking' | 'savings';
export type AccountCategory = 'reserve' | 'goal';
/**
 * Conta referida por um lançamento. Não guarda saldo corrente.
 * `openingBalance` é a abertura, somada antes das linhas.
 */
export interface Account {
    id: string;
    type: AccountType;
    name: string;
    description: string;
    openingBalance: number;
    active: boolean;
    linkedAccountId?: string;
    category?: AccountCategory;
    createdAt: string;
}
