import type { LedgerRepository } from '../ports/ledger-repository';

export async function removeTransaction(
	repository: LedgerRepository,
	id: string
): Promise<void> {
	await repository.deleteTransaction(id);
}
