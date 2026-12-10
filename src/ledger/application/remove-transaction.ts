import type { LedgerRepository } from '../ports/ledger-repository';

export async function removerTransacao(
	repository: LedgerRepository,
	id: string
): Promise<void> {
	await repository.removerTransacao(id);
}
