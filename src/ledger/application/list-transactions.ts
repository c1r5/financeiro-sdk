import { buscar, filtrarPorMes, filtrarPorTipo } from '../domain/filter-entries';
import { ordenar } from '../domain/sort-entries';
import type { TipoTransacao, Transacao } from '../domain/transaction';
import type { RepositorioDoLivro } from '../ports/ledger-repository';

export interface FiltroDeTransacoes {
	mes?: number;
	ano?: number;
	tipo?: TipoTransacao;
	texto?: string;
}

export async function listarTransacoes(
	repositorio: RepositorioDoLivro,
	filtro: FiltroDeTransacoes = {}
): Promise<Transacao[]> {
	let lista = ordenar(await repositorio.listarTransacoes());
	if (filtro.mes !== undefined && filtro.ano !== undefined) {
		lista = filtrarPorMes(lista, filtro.mes, filtro.ano);
	}
	if (filtro.tipo !== undefined) {
		lista = filtrarPorTipo(lista, filtro.tipo);
	}
	if (filtro.texto !== undefined) {
		lista = buscar(lista, filtro.texto);
	}
	return lista;
}
