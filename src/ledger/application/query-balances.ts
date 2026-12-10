import { calculateBalances } from '../domain/calculate-balances';
import type { Balances } from '../domain/balances';
import type { Clock } from '../ports/clock';
import type { LedgerRepository } from '../ports/ledger-repository';

export async function queryBalances(
	repository: LedgerRepository,
	clock: Clock
): Promise<Balances> {
	const accounts = await repository.listAccounts();
	const transactions = await repository.listTransactions();
	return calculateBalances(accounts, transactions, clock.today());
}
