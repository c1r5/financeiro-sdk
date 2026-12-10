import { registrarLinha, type NovaLinha } from '../domain/record-entry';
import type { Transacao } from '../domain/transaction';
import type { GeradorDeId } from '../ports/id-generator';
import type { Relogio } from '../ports/clock';
import type { RepositorioDoLivro } from '../ports/ledger-repository';

export type EntradaDeTransacao = Omit<NovaLinha, 'id' | 'criadoEm'>;

export async function registrarTransacao(
	repositorio: RepositorioDoLivro,
	relogio: Relogio,
	ids: GeradorDeId,
	entrada: EntradaDeTransacao
): Promise<Transacao> {
	const transacao = registrarLinha({
		...entrada,
		id: ids.novoId(),
		criadoEm: relogio.agora()
	});
	await repositorio.incluirTransacao(transacao);
	return transacao;
}
