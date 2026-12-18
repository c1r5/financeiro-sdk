import type { Card } from '../card/card';
import type { Forecast } from '../forecast/forecast';
import type { Account } from '../ledger/domain/account';
import type { Transaction } from '../ledger/domain/transaction';
import type { Recurring } from '../recurring/recurring';
import { monthsBetween } from '../calendar';
import { bucket } from '../limit/daily';
import { debtUsage, type DebtLine } from './split';

export interface CycleWindow {
	start: string;
	end: string;
}

export interface CycleDebtLine {
	id: string;
	kind: 'payable' | 'paid';
	date: string;
	amount: number;
	description: string;
}

export interface CycleDebts {
	total: number;
	ceiling: number;
	excess: number;
	lines: CycleDebtLine[];
}

export interface CycleReserve {
	contributed: number;
	ceiling: number;
	excess: number;
}

function periodMonths(window: CycleWindow): string[] {
	return monthsBetween(window.start.slice(0, 7), window.end.slice(0, 7));
}

function inside(date: string, window: CycleWindow): boolean {
	return date >= window.start && date <= window.end;
}

function excessInCycle(total: number, ceiling: number, income: number): number {
	if (income <= 0) return 0;
	return Math.max(0, total - ceiling);
}

function byDateThenId(left: CycleDebtLine, right: CycleDebtLine): number {
	if (left.date < right.date) return -1;
	if (left.date > right.date) return 1;
	if (left.id < right.id) return -1;
	if (left.id > right.id) return 1;
	return 0;
}

function paymentOf(line: DebtLine): string | undefined {
	if (line.ref?.type === 'recurring') return line.ref.paymentTransactionId;
	return undefined;
}

/**
 * Dívidas do ciclo: cada mês civil da janela entra pelo uso de dívidas e as
 * linhas são recortadas pela janela. Um pagamento vinculado a recorrência vale
 * uma vez só, mesmo quando o mês civil e a data do pagamento caem em meses
 * diferentes.
 */
export function debtsInCycle(input: {
	recurrings: Recurring[];
	forecasts: Forecast[];
	cards: Card[];
	transactions: Transaction[];
	income: number;
	percent: number;
	window: CycleWindow;
	today: string;
}): CycleDebts {
	const lines: CycleDebtLine[] = [];
	const seen = new Set<string>();
	for (const monthRef of periodMonths(input.window)) {
		const [year, month] = monthRef.split('-').map(Number);
		const usage = debtUsage({
			recurrings: input.recurrings,
			forecasts: input.forecasts,
			cards: input.cards,
			transactions: input.transactions,
			month,
			year,
			today: input.today
		});
		const monthLines: { kind: 'payable' | 'paid'; line: DebtLine }[] = [
			...usage.toPay.map((line) => ({ kind: 'payable' as const, line })),
			...usage.paid.map((line) => ({ kind: 'paid' as const, line }))
		];
		for (const { kind, line } of monthLines) {
			if (!inside(line.date, input.window)) continue;
			const key = paymentOf(line) ?? `${monthRef}:${line.id}`;
			if (seen.has(key)) continue;
			seen.add(key);
			lines.push({
				id: line.id,
				kind,
				date: line.date,
				amount: line.amount,
				description: line.description
			});
		}
	}
	// A fatura em aberto entra pelo saldo restante; o pagamento entra pelo que
	// já saiu. Juntos, somam o gasto da fatura uma vez só e o total não cai no
	// dia do pagamento.
	for (const transaction of input.transactions) {
		if (transaction.type !== 'invoice-payment') continue;
		if (!inside(transaction.date, input.window)) continue;
		if (seen.has(transaction.id)) continue;
		seen.add(transaction.id);
		lines.push({
			id: transaction.id,
			kind: 'paid',
			date: transaction.date,
			amount: transaction.amount,
			description: transaction.description
		});
	}
	lines.sort(byDateThenId);
	const total = lines.reduce((sum, line) => sum + line.amount, 0);
	const ceiling = bucket(input.income, input.percent);
	return { total, ceiling, excess: excessInCycle(total, ceiling, input.income), lines };
}

/** Aportes do ciclo: transferências que entraram em conta de reserva. */
export function reserveInCycle(input: {
	accounts: Account[];
	transactions: Transaction[];
	income: number;
	percent: number;
	window: CycleWindow;
}): CycleReserve {
	const reserveIds = new Set(
		input.accounts
			.filter((account) => account.type === 'savings' && account.category === 'reserve')
			.map((account) => account.id)
	);
	let contributed = 0;
	for (const transaction of input.transactions) {
		if (transaction.type !== 'transfer') continue;
		if (!transaction.destinationAccountId) continue;
		if (!reserveIds.has(transaction.destinationAccountId)) continue;
		if (!inside(transaction.date, input.window)) continue;
		contributed += transaction.amount;
	}
	const ceiling = bucket(input.income, input.percent);
	return {
		contributed,
		ceiling,
		excess: excessInCycle(contributed, ceiling, input.income)
	};
}
