import { searchEntries, filterByMonth, filterByType } from '../domain/filter-entries';
import { sortEntries } from '../domain/sort-entries';
export async function listTransactions(repository, filter = {}) {
    let list = sortEntries(await repository.listTransactions());
    if (filter.month !== undefined && filter.year !== undefined) {
        list = filterByMonth(list, filter.month, filter.year);
    }
    if (filter.type !== undefined) {
        list = filterByType(list, filter.type);
    }
    if (filter.text !== undefined) {
        list = searchEntries(list, filter.text);
    }
    return list;
}
//# sourceMappingURL=list-transactions.js.map