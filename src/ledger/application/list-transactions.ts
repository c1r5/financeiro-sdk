import { buscar, filtrarPorMes, filtrarPorTipo } from '../domain/filter-entries';
import { ordenar } from '../domain/sort-entries';
import type { TransactionType, Transaction } from '../domain/transaction';
import type { LedgerRepository } from '../ports/ledger-repository';

export interface TransactionFilter {
	month?: number;
	year?: number;
	type?: TransactionType;
	text?: string;
}

export async function listarTransacoes(
	repository: LedgerRepository,
	filter: TransactionFilter = {}
): Promise<Transaction[]> {
	let list = ordenar(await repository.listarTransacoes());
	if (filter.month !== undefined && filter.year !== undefined) {
		list = filtrarPorMes(list, filter.month, filter.year);
	}
	if (filter.type !== undefined) {
		list = filtrarPorTipo(list, filter.type);
	}
	if (filter.text !== undefined) {
		list = buscar(list, filter.text);
	}
	return list;
}
