import { searchEntries, filterByMonth, filterByType } from '../domain/filter-entries';
import { sortEntries } from '../domain/sort-entries';
import type { TransactionType, Transaction } from '../domain/transaction';
import type { LedgerRepository } from '../ports/ledger-repository';

export interface TransactionFilter {
	month?: number;
	year?: number;
	type?: TransactionType;
	text?: string;
}

export async function listTransactions(
	repository: LedgerRepository,
	filter: TransactionFilter = {}
): Promise<Transaction[]> {
	let list = sortEntries(await repository.listTransactions());
	if (filter.month !== undefined && filter.year !== undefined) {
		list = filterByMonth(list, filter.month, filter.year);
	}
	if (filter.type !== undefined) {
		list = filterByType(list, filter.type);
	}
	if (filter.text !== undefined) {
		list = searchEntries(list, filter.text);
	}
	return list;
}
