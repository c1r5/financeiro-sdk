import type { RepositorioDoLivro } from '../ports/ledger-repository';

export async function removerTransacao(
	repositorio: RepositorioDoLivro,
	id: string
): Promise<void> {
	await repositorio.removerTransacao(id);
}
