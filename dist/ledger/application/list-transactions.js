import { buscar, filtrarPorMes, filtrarPorTipo } from '../domain/filter-entries';
import { ordenar } from '../domain/sort-entries';
export async function listarTransacoes(repository, filter = {}) {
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
//# sourceMappingURL=list-transactions.js.map