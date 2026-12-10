import type { TransactionType } from './transaction';

export function isEntrada(type: TransactionType): boolean {
	return type === 'income';
}

export function isSaida(type: TransactionType): boolean {
	return type === 'expense' || type === 'invoice-payment';
}
