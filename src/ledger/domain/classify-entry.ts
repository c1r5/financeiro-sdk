import type { TransactionType } from './transaction';

export function isIncome(type: TransactionType): boolean {
	return type === 'income';
}

export function isExpense(type: TransactionType): boolean {
	return type === 'expense' || type === 'invoice-payment';
}
