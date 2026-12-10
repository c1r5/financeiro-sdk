import type { AccountCategory, Account, AccountType } from '../ledger/domain/account';
import type { Transaction } from '../ledger/domain/transaction';
export declare function poupancasVinculadas(accounts: Account[], checkingId: string): Account[];
export declare function poupancaDoProposito(accounts: Account[], checkingId: string, purpose: AccountCategory): Account | undefined;
export interface AccountOpening {
    id: string;
    createdAt: string;
    today: string;
    type: AccountType;
    name: string;
    description: string;
    openingBalance: number;
    linkedAccountId?: string;
    category?: AccountCategory;
    entryId?: string;
}
export declare function abrirConta(input: AccountOpening): {
    account: Account;
    entry?: Transaction;
};
