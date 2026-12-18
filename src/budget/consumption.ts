import { assertKnownCategory, CATEGORIES, type Category } from '../categories/catalog';
import type { TransactionCategory } from '../ledger/domain/transaction';
import { budgetStatus, type BudgetStatus } from './state';

/** Um teto por categoria. `updatedAt` é carimbo do cliente, preservado como veio. */
export interface CategoryBudget {
	category: TransactionCategory;
	ceiling: number;
	updatedAt?: string;
}

/** Uma linha de gasto ou de comprometido já recortada pelo cliente. */
export interface SpentLine {
	category: TransactionCategory;
	amount: number;
}

export interface CategoryConsumption {
	category: TransactionCategory;
	ceiling: number;
	spent: number;
	committed: number;
	remaining: number;
	percent: number | null;
	status: BudgetStatus;
}

/**
 * Consumo de cada teto. O realizado e o comprometido chegam como linhas; a
 * soma é por categoria. Teto sem linha nenhuma continua na saída, com zero, e
 * a ordem é a da categoria, para o cliente não ter que reordenar.
 */
export function categoryConsumption(
	ceilings: CategoryBudget[],
	spent: SpentLine[],
	committed: SpentLine[],
	catalog: Category[] = CATEGORIES
): CategoryConsumption[] {
	for (const ceiling of ceilings) assertKnownCategory(ceiling.category, catalog);
	const spentBy = sumByCategory(spent);
	const committedBy = sumByCategory(committed);
	return [...ceilings]
		.sort((left, right) => compareCategory(left.category, right.category))
		.map((ceiling) => {
			const rowSpent = spentBy.get(ceiling.category) ?? 0;
			const rowCommitted = committedBy.get(ceiling.category) ?? 0;
			// A regra do CLI soma tudo e só arredonda no fim.
			const remaining = ceiling.ceiling - rowSpent - rowCommitted;
			const percent =
				ceiling.ceiling > 0 ? Math.round((rowSpent * 100) / ceiling.ceiling) : null;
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
export function unbudgetedCategories(spent: SpentLine[], ceilings: CategoryBudget[]): SpentLine[] {
	const budgeted = new Set(ceilings.map((ceiling) => ceiling.category));
	return spent.filter((line) => !budgeted.has(line.category));
}

function sumByCategory(lines: SpentLine[]): Map<TransactionCategory, number> {
	const totals = new Map<TransactionCategory, number>();
	for (const line of lines) {
		totals.set(line.category, (totals.get(line.category) ?? 0) + line.amount);
	}
	return totals;
}

/** Comparação por unidade de código: estável e independente de locale. */
function compareCategory(left: TransactionCategory, right: TransactionCategory): number {
	if (left < right) return -1;
	if (left > right) return 1;
	return 0;
}
