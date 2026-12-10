import { registrarLinha, type NewEntry } from '../domain/record-entry';
import type { Transaction } from '../domain/transaction';
import type { IdGenerator } from '../ports/id-generator';
import type { Clock } from '../ports/clock';
import type { LedgerRepository } from '../ports/ledger-repository';

export type TransactionInput = Omit<NewEntry, 'id' | 'createdAt'>;

export async function registrarTransacao(
	repository: LedgerRepository,
	clock: Clock,
	ids: IdGenerator,
	input: TransactionInput
): Promise<Transaction> {
	const transaction = registrarLinha({
		...input,
		id: ids.novoId(),
		createdAt: clock.agora()
	});
	await repository.incluirTransacao(transaction);
	return transaction;
}
