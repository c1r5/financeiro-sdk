import { collectRealized } from '../band/collect';
import type { SpendingBasis } from '../band/basis';
import { CATEGORIES, assertKnownCategory, type Category } from '../categories/catalog';
import type { Cycle } from '../cycle/resolve';
import type { Forecast } from '../forecast/forecast';
import { DomainError } from '../ledger/domain/error';
import type { Transaction, TransactionCategory } from '../ledger/domain/transaction';
import type { Recurring } from '../recurring/recurring';

/**
 * Custo essencial da RFC-012, na ordem da RFC: moradia, contas, mercado,
 * alimentação, transporte, saúde, farmácia e educação. A lista é o padrão;
 * `essentialMonthly` aceita um recorte dela.
 */
export const ESSENTIAL_CATEGORIES: readonly TransactionCategory[] = [
	'housing',
	'utilities',
	'groceries',
	'food',
	'transport',
	'health',
	'pharmacy',
	'education'
];

/**
 * Ciclo fechado que entra na média. A janela é decidida pelo chamador; aqui só
 * chegam os ciclos cujo `end` já passou. O rótulo devolvido é `start..end`.
 */
export interface EssentialCycle {
	start: string;
	end: string;
}

export interface EssentialMonthlyInput {
	closedCycles: EssentialCycle[];
	transactions: Transaction[];
	recurrings: Recurring[];
	forecasts: Forecast[];
	categories: readonly string[];
	basis: SpendingBasis;
	catalog?: Category[];
}

export interface CategoryAverage {
	category: TransactionCategory;
	average: number;
}

export interface EssentialCycleSpend {
	start: string;
	end: string;
	spent: number;
}

export interface EssentialMonthlyResult {
	essentialMonthly: number;
	perCategory: CategoryAverage[];
	cycles: string[];
	perCycle: EssentialCycleSpend[];
}

/**
 * Custo essencial mensal médio nos ciclos fechados recebidos. Cada ciclo vira
 * uma janela própria e passa por `collectRealized`, a mesma coleta da faixa:
 * recorrência paga volta pelo valor real, pagamento de fatura não conta e
 * compra no cartão entra pela competência quando a base é `cash+card`. O filtro
 * pelas categorias essenciais acontece depois da coleta, sobre a lista que já
 * passou pela dedupe.
 *
 * `categories` restringe `ESSENTIAL_CATEGORIES`; lista vazia usa o padrão. Uma
 * categoria extra com fluxo de saída pode ser pedida e entra depois das da
 * RFC, na ordem do pedido. Sem ciclo nenhum a média é zero, não `NaN`: quem
 * decide que a base é desconhecida é `coverage`.
 */
export function essentialMonthly(input: EssentialMonthlyInput): EssentialMonthlyResult {
	const catalog = input.catalog ?? CATEGORIES;
	const selected = essentialSelection(input.categories, catalog);
	const totals = new Map<TransactionCategory, number>();
	for (const category of selected) totals.set(category, 0);

	let total = 0;
	const cycles: string[] = [];
	const perCycle: EssentialCycleSpend[] = [];
	for (const closed of input.closedCycles) {
		const realized = collectRealized({
			accounts: [],
			transactions: input.transactions,
			recurrings: input.recurrings,
			forecasts: input.forecasts,
			cards: [],
			cycle: closedCycle(closed),
			basis: input.basis,
			asOf: closed.end,
			catalog
		});
		let spent = 0;
		for (const expense of realized.expenses) {
			const current = totals.get(expense.category);
			if (current === undefined) continue;
			totals.set(expense.category, current + expense.amount);
			total += expense.amount;
			spent += expense.amount;
		}
		cycles.push(`${closed.start}..${closed.end}`);
		perCycle.push({ start: closed.start, end: closed.end, spent });
	}

	const divisor = input.closedCycles.length;
	return {
		essentialMonthly: divisor === 0 ? 0 : Math.round(total / divisor),
		perCategory: selected.map((category) => ({
			category,
			average: divisor === 0 ? 0 : Math.round((totals.get(category) ?? 0) / divisor)
		})),
		cycles,
		perCycle
	};
}

/**
 * Ciclo sintético de uma janela já fechada. Não há salário nem ciclo seguinte:
 * `asOf = end` já congela o realizado, e o que sobra são só os dias restantes
 * zerados.
 */
function closedCycle(cycle: EssentialCycle): Cycle {
	return {
		start: cycle.start,
		end: cycle.end,
		daysRemaining: 0,
		salary: null,
		noNextIncome: true
	};
}

/**
 * Recorte validado contra o catálogo. Categoria inexistente e categoria sem
 * fluxo de saída (`salary`, `transfer`, `credit-card`) não podem ser custo
 * essencial e caem no mesmo `unknown_category`.
 */
function essentialSelection(
	requested: readonly string[],
	catalog: Category[]
): TransactionCategory[] {
	if (requested.length === 0) return [...ESSENTIAL_CATEGORIES];

	const selected = new Set<TransactionCategory>();
	for (const value of requested) {
		const category = assertKnownCategory(value, catalog);
		if (!hasExpenseFlow(category, catalog)) throw new DomainError('unknown_category');
		selected.add(category);
	}

	const ordered = ESSENTIAL_CATEGORIES.filter((category) => selected.has(category));
	for (const category of selected) {
		if (!ordered.includes(category)) ordered.push(category);
	}
	return ordered;
}

function hasExpenseFlow(category: TransactionCategory, catalog: Category[]): boolean {
	return catalog.some(
		(candidate) => candidate.value === category && candidate.flow.includes('expense')
	);
}
