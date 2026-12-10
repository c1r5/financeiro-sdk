import type { BudgetStatus } from './state';
import type { CategoryConsumption, SpentLine } from './consumption';

/** O total dos tetos, somado como o `budget show` do CLI soma. */
export interface BudgetSummary {
	ceiling: number;
	spent: number;
	committed: number;
	remaining: number;
	percent: number | null;
	status: BudgetStatus;
}

/** O total herda o pior status da linha: um estouro não se dilui na soma. */
export function budgetSummary(categories: CategoryConsumption[]): BudgetSummary {
	const ceiling = categories.reduce((total, row) => total + row.ceiling, 0);
	const spent = categories.reduce((total, row) => total + row.spent, 0);
	const committed = categories.reduce((total, row) => total + row.committed, 0);
	return {
		ceiling,
		spent,
		committed,
		remaining: ceiling - spent - committed,
		percent: ceiling > 0 ? Math.round((spent * 100) / ceiling) : null,
		status: worst(categories)
	};
}

/**
 * As linhas do teto, só texto: sem cor, sem cursor e sem terminal. Quem
 * formata por modo (texto, itens ou JSON) é o cliente; aqui a saída é uma array
 * de strings pronta para `console.log` ou para uma célula de tabela.
 */
export function budgetText(input: {
	categories: CategoryConsumption[];
	unbudgeted: SpentLine[];
}): string[] {
	const summary = budgetSummary(input.categories);
	return [
		`total ${summary.ceiling} ${summary.spent} ${summary.committed} ${summary.remaining} ${percentText(summary.percent)} ${summary.status}`,
		...input.categories.map(
			(row) =>
				`category ${row.category} ${row.ceiling} ${row.spent} ${row.committed} ${row.remaining} ${percentText(row.percent)} ${row.status}`
		),
		...unbudgetedText(input.unbudgeted)
	];
}

function worst(categories: CategoryConsumption[]): BudgetStatus {
	if (categories.some((row) => row.status === 'over')) return 'over';
	if (categories.some((row) => row.status === 'near')) return 'near';
	return 'ok';
}

/** As linhas sem teto, somadas por categoria e em ordem de categoria. */
function unbudgetedText(spent: SpentLine[]): string[] {
	const totals = new Map<string, number>();
	for (const line of spent) {
		totals.set(line.category, (totals.get(line.category) ?? 0) + line.amount);
	}
	return [...totals.entries()]
		.filter(([, amount]) => amount > 0)
		.sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
		.map(([category, amount]) => `unbudgeted ${category} ${amount}`);
}

/** Sem teto não existe percentual, e o CLI escreve `-` no lugar. */
function percentText(percent: number | null): string {
	return percent === null ? '-' : String(percent);
}
