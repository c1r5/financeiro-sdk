import { assertKnownCategory, CATEGORIES } from '../categories/catalog';
import { budgetStatus } from './state';
/**
 * Consumo de cada teto. O realizado e o comprometido chegam como linhas; a
 * soma é por categoria. Teto sem linha nenhuma continua na saída, com zero, e
 * a ordem é a da categoria, para o cliente não ter que reordenar.
 */
export function categoryConsumption(ceilings, spent, committed, catalog = CATEGORIES) {
    for (const ceiling of ceilings)
        assertKnownCategory(ceiling.category, catalog);
    const spentBy = sumByCategory(spent);
    const committedBy = sumByCategory(committed);
    return [...ceilings]
        .sort((left, right) => compareCategory(left.category, right.category))
        .map((ceiling) => {
        const rowSpent = spentBy.get(ceiling.category) ?? 0;
        const rowCommitted = committedBy.get(ceiling.category) ?? 0;
        // A regra do CLI soma tudo e só arredonda no fim.
        const remaining = ceiling.ceiling - rowSpent - rowCommitted;
        const percent = ceiling.ceiling > 0 ? Math.round((rowSpent * 100) / ceiling.ceiling) : null;
        return {
            category: ceiling.category,
            ceiling: ceiling.ceiling,
            spent: rowSpent,
            committed: rowCommitted,
            remaining,
            percent,
            status: budgetStatus(remaining, percent)
        };
    });
}
/**
 * As linhas de gasto sem teto correspondente, na ordem recebida. O
 * agrupamento por categoria fica em `report.ts`; aqui a linha é preservada
 * porque o cliente pode querer o item, não só o total.
 */
export function unbudgetedCategories(spent, ceilings) {
    const budgeted = new Set(ceilings.map((ceiling) => ceiling.category));
    return spent.filter((line) => !budgeted.has(line.category));
}
function sumByCategory(lines) {
    const totals = new Map();
    for (const line of lines) {
        totals.set(line.category, (totals.get(line.category) ?? 0) + line.amount);
    }
    return totals;
}
/** Comparação por unidade de código: estável e independente de locale. */
function compareCategory(left, right) {
    if (left < right)
        return -1;
    if (left > right)
        return 1;
    return 0;
}
//# sourceMappingURL=consumption.js.map