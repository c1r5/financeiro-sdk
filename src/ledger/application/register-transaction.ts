import type { Category } from '../../categories/catalog';
import { recordEntry, type NewEntry } from '../domain/record-entry';
import type { Transaction } from '../domain/transaction';
import type { IdGenerator } from '../ports/id-generator';
import type { Clock } from '../ports/clock';
import type { LedgerRepository } from '../ports/ledger-repository';

export type TransactionInput = Omit<NewEntry, 'id' | 'createdAt'>;

export async function registerTransaction(
	repository: LedgerRepository,
	clock: Clock,
	ids: IdGenerator,
	input: TransactionInput,
	catalog?: Category[]
): Promise<Transaction> {
	const transaction = recordEntry(
		{
			...input,
			id: ids.newId(),
			createdAt: clock.now()
		},
		catalog
	);
	await repository.insertTransaction(transaction);
	return transaction;
}
