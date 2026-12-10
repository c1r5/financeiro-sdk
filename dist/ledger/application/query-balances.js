import { calculateBalances } from '../domain/calculate-balances';
export async function queryBalances(repository, clock) {
    const accounts = await repository.listAccounts();
    const transactions = await repository.listTransactions();
    return calculateBalances(accounts, transactions, clock.today());
}
//# sourceMappingURL=query-balances.js.map