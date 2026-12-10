import type { Transaction } from './transaction';

export function sortEntries(transactions: Transaction[]): Transaction[] {
	return [...transactions].sort((a, b) => {
		const dateOrder = a.date.localeCompare(b.date);
		if (dateOrder !== 0) return dateOrder;
		return a.createdAt.localeCompare(b.createdAt);
	});
}
