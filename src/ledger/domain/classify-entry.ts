import type { TransactionType } from './transaction';

export function isEntrada(type: TransactionType): boolean {
	return type === 'entrada';
}

export function isSaida(type: TransactionType): boolean {
	return type === 'saida' || type === 'pagamento-fatura';
}
