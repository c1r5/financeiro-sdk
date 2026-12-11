import { isBandCategory } from '../band/basis';
import { collectCommitted, collectRealized } from '../band/collect';
import { categoryConsumption, type CategoryBudget, type SpentLine } from '../budget/consumption';
import {
	openingIncome,
	resolveCycle,
	salaryCalendar,
	type Cycle,
	type CycleInput
} from '../cycle/resolve';
import type { Forecast } from '../forecast/forecast';
import type { Account } from '../ledger/domain/account';
import { DomainError } from '../ledger/domain/error';
import type { Transaction } from '../ledger/domain/transaction';
import type { Recurring } from '../recurring/recurring';

/** Base do fechamento. `cash` é o padrão da issue; `all` soma caixa e cartão. */
export type CloseBasis = 'cash' | 'card' | 'all';

/** Janela do documento: mês civil ou ciclo de salário. */
export type CloseCycleKind = 'month' | 'salary';

/** Aviso do fechamento. `month_open` sai quando `asOf` ainda está no mês pedido. */
export type CloseWarning = 'month_open';

export interface CloseMonthInput {
	month: string;
	cycle: CloseCycleKind;
	basis: CloseBasis;
	asOf: string;
	accounts: Account[];
	transactions: Transaction[];
	recurrings: Recurring[];
	forecasts: Forecast[];
	budgets: CategoryBudget[];
}

export interface CloseCategory {
	category: string;
	planned: number;
	actual: number;
	variance: number;
}

export interface CloseMonth {
	month: string;
	cycle: { start: string; end: string };
	basis: string;
	planned: number;
	actual: number;
	variance: number;
	varianceBps: number | null;
	categories: CloseCategory[];
	openCommitments: number;
	warnings: CloseWarning[];
}

/**
 * Documento de fechamento: teto contra realizado, por categoria. A mesma
 * entrada devolve a mesma saída; o carimbo `closedAt` fica no cliente.
 *
 * `cash` usa a coleta da faixa sem cartão. `card` soma só `card-expense` pela
 * data da compra na janela. `all` soma os dois. `invoice-payment` e `transfer`
 * não entram em nenhuma base.
 *
 * Mês depois de `asOf` lança `invalid_amount`. Mês igual a `asOf` avisa
 * `month_open`.
 */
export function closeMonth(input: CloseMonthInput): CloseMonth {
	if (input.asOf.slice(0, 7) < input.month) throw new DomainError('invalid_amount');

	const cycle = closeCycle(input);
	const { spent, committed } = closeActivity(input, cycle);
	const rows = categoryConsumption(input.budgets, spent, []);
	const planned = rows.reduce((total, row) => total + row.ceiling, 0);
	const actual = rows.reduce((total, row) => total + row.spent, 0);
	const variance = planned - actual;
	const warnings: CloseWarning[] = [];
	if (input.asOf.slice(0, 7) === input.month) warnings.push('month_open');

	return {
		month: input.month,
		cycle: { start: cycle.start, end: cycle.end },
		basis: input.basis,
		planned,
		actual,
		variance,
		varianceBps: planned !== 0 ? Math.round((variance * 10000) / planned) : null,
		categories: rows.map((row) => ({
			category: row.category,
			planned: row.ceiling,
			actual: row.spent,
			variance: row.ceiling - row.spent
		})),
		openCommitments: committed,
		warnings
	};
}

/**
 * `month` força o mês civil: `resolveCycle` sem datas de salário abre no dia 1
 * e fecha no último. `salary` usa o calendário que o ciclo já monta.
 */
function closeCycle(input: CloseMonthInput): Cycle {
	if (input.cycle === 'month') {
		return resolveCycle({
			month: input.month,
			asOf: input.asOf,
			income: { amount: 0, source: 'none' },
			salaryDates: []
		});
	}
	const cycleInput: CycleInput = {
		month: input.month,
		asOf: input.asOf,
		recurrings: input.recurrings,
		forecasts: input.forecasts,
		transactions: input.transactions
	};
	return resolveCycle({
		month: input.month,
		asOf: input.asOf,
		income: openingIncome(cycleInput),
		salaryDates: salaryCalendar(cycleInput)
	});
}

function closeActivity(
	input: CloseMonthInput,
	cycle: Cycle
): { spent: SpentLine[]; committed: number } {
	const spent: SpentLine[] = [];
	let committed = 0;

	if (input.basis === 'cash' || input.basis === 'all') {
		const band = {
			accounts: input.accounts,
			transactions: input.transactions,
			recurrings: input.recurrings,
			forecasts: input.forecasts,
			cards: [],
			cycle,
			basis: 'cash' as const,
			asOf: input.asOf
		};
		for (const expense of collectRealized(band).expenses) {
			spent.push({ category: expense.category, amount: expense.amount });
		}
		committed += collectCommitted(band).total;
	}

	if (input.basis === 'card' || input.basis === 'all') {
		const cutoff = input.asOf < cycle.end ? input.asOf : cycle.end;
		for (const transaction of input.transactions) {
			if (transaction.type !== 'card-expense') continue;
			if (!isBandCategory(transaction.category)) continue;
			if (transaction.date < cycle.start || transaction.date > cycle.end) continue;
			if (transaction.date <= cutoff) {
				spent.push({ category: transaction.category, amount: transaction.amount });
				continue;
			}
			committed += transaction.amount;
		}
	}

	return { spent, committed };
}
