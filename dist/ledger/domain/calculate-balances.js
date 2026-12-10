import { CivilDate } from './civil-date';
/**
 * Saldo de cada conta ativa. Linha com `date` posterior a `today` permanece no
 * razão e não entra neste saldo. `card-expense` não posta em conta bancária.
 */
export function calculateBalances(accounts, transactions, today) {
    const limit = CivilDate.from(today);
    const balanceMap = new Map();
    for (const account of accounts) {
        if (account.active) {
            balanceMap.set(account.id, account.openingBalance);
        }
    }
    const sorted = [...transactions]
        .filter((t) => t.date <= limit.value)
        .sort((a, b) => {
        const dateOrder = a.date.localeCompare(b.date);
        if (dateOrder !== 0)
            return dateOrder;
        return a.createdAt.localeCompare(b.createdAt);
    });
    for (const t of sorted) {
        const currentBalance = balanceMap.get(t.accountId) ?? 0;
        switch (t.type) {
            case 'income':
                balanceMap.set(t.accountId, currentBalance + t.amount);
                break;
            case 'expense':
            case 'invoice-payment':
                balanceMap.set(t.accountId, currentBalance - t.amount);
                break;
            case 'card-expense':
                break;
            case 'transfer':
                balanceMap.set(t.accountId, currentBalance - t.amount);
                if (t.destinationAccountId) {
                    const destinationBalance = balanceMap.get(t.destinationAccountId) ?? 0;
                    balanceMap.set(t.destinationAccountId, destinationBalance + t.amount);
                }
                break;
        }
    }
    const activeAccounts = accounts.filter((c) => c.active);
    const accountBalances = activeAccounts.map((account) => ({
        account,
        balance: balanceMap.get(account.id) ?? 0
    }));
    const totalChecking = accountBalances
        .filter((s) => s.account.type === 'checking')
        .reduce((acc, s) => acc + s.balance, 0);
    const totalSavings = accountBalances
        .filter((s) => s.account.type === 'savings')
        .reduce((acc, s) => acc + s.balance, 0);
    return {
        accounts: accountBalances,
        totalChecking,
        totalSavings,
        total: totalChecking + totalSavings
    };
}
//# sourceMappingURL=calculate-balances.js.map