import { calcularSaldos } from '../domain/calculate-balances';
import type { Saldos } from '../domain/balances';
import type { Relogio } from '../ports/clock';
import type { RepositorioDoLivro } from '../ports/ledger-repository';

export async function consultarSaldos(
	repositorio: RepositorioDoLivro,
	relogio: Relogio
): Promise<Saldos> {
	const contas = await repositorio.listarContas();
	const transacoes = await repositorio.listarTransacoes();
	return calcularSaldos(contas, transacoes, relogio.hoje());
}
