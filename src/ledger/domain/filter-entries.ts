import type { TransactionType, Transaction } from './transaction';

export function filterByMonth(transactions: Transaction[], month: number, year: number): Transaction[] {
	const monthStr = String(month).padStart(2, '0');
	const prefix = `${year}-${monthStr}`;
	return transactions.filter((t) => t.date.startsWith(prefix));
}

export function filterByType(transactions: Transaction[], type: TransactionType): Transaction[] {
	return transactions.filter((t) => t.type === type);
}

export function searchEntries(transactions: Transaction[], search: string): Transaction[] {
	const searchLower = search.toLowerCase();
	return transactions.filter(
		(t) =>
			t.description.toLowerCase().includes(searchLower) ||
			t.category.toLowerCase().includes(searchLower)
	);
}
