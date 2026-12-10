import type { Account } from './account';
export interface AccountBalance {
    account: Account;
    balance: number;
}
export interface Balances {
    accounts: AccountBalance[];
    totalChecking: number;
    totalSavings: number;
    total: number;
}
