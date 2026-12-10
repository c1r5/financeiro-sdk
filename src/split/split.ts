import { ehDivida } from '../categories/catalog';
import { avancarMes } from '../calendar';
import type { Card } from '../card/card';
import type { IncomeSplit } from '../settings/settings';
import { filtrarPorMes } from '../ledger/domain/filter-entries';
import type { Account } from '../ledger/domain/account';
import type { AccountBalance } from '../ledger/domain/balances';
import type { Transaction } from '../ledger/domain/transaction';
import { aplicavelNoMes as previsaoNoMes, type Forecast } from '../forecast/forecast';
import { calcularEventosFatura } from '../projection/projection';
import {
	aplicavelNoMes as recorrenteNoMes,
	dataDaOcorrencia,
	statusNoMes,
	type Recurring
} from '../recurring/recurring';

export type DebtUsageSource = 'Previsão' | 'Recorrente' | 'Transação' | 'Fatura';

export type DebtLineRef =
	| { type: 'recorrente'; recurring: Recurring; monthRef: string; paymentTransactionId?: string }
	| { type: 'simulacao'; item: Forecast; occurrenceDate: string }
	| {
			type: 'fatura';
			cardId: string;
			invoiceReference: string;
			amount: number;
			dueDate: string;
	  };

export interface DebtLine {
	id: string;
	description: string;
	amount: number;
	date: string;
	source: DebtUsageSource;
	actionable: boolean;
	ref: DebtLineRef | null;
}

export interface DebtCostHorizon {
	months: number;
	debtCost: number;
	bucketAccumulated: number;
	excess: number;
}

export interface DebtUsage {
	toPay: DebtLine[];
	paid: DebtLine[];
	totalToPay: number;
	totalPaid: number;
}

export interface SplitResult {
	totalIncome: number;
	general: number;
	debts: number;
	reserve: number;
}

function byDate(a: DebtLine, b: DebtLine): number {
	if (a.date < b.date) return -1;
	if (a.date > b.date) return 1;
	return 0;
}

function monthAt(
	year: number,
	month: number,
	offset: number
): { year: number; month: number; monthRef: string } {
	const monthRef = avancarMes(`${year}-${String(month).padStart(2, '0')}`, offset);
	const [yearIter, monthIter] = monthRef.split('-').map(Number);
	return { year: yearIter, month: monthIter, monthRef };
}

export function calcularDivisao(params: {
	recurrings: Recurring[];
	forecasts: Forecast[];
	month: number;
	year: number;
	split: IncomeSplit;
}): SplitResult {
	const { recurrings, forecasts, month, year, split } = params;
	const monthRef = `${year}-${String(month).padStart(2, '0')}`;
	const totalRecurrings = recurrings
		.filter((r) => r.active && r.type === 'entrada' && recorrenteNoMes(r, monthRef))
		.reduce((total, r) => total + r.expectedAmount, 0);
	const totalForecasts = forecasts
		.filter((g) => g.type === 'entrada' && previsaoNoMes(g, monthRef))
		.reduce((total, g) => total + g.amount, 0);
	const totalIncome = totalRecurrings + totalForecasts;
	const debts = Math.round((totalIncome * split.debts) / 100);
	const reserve = Math.round((totalIncome * split.reserve) / 100);
	const general = totalIncome - debts - reserve;
	return { totalIncome, general, debts, reserve };
}

export function calcularUsoDividas(params: {
	recurrings: Recurring[];
	transactions: Transaction[];
	forecasts: Forecast[];
	cards: Card[];
	month: number;
	year: number;
	today: string;
}): DebtUsage {
	const { recurrings, transactions, forecasts, cards, month, year, today } = params;
	const monthRef = `${year}-${String(month).padStart(2, '0')}`;
	const debtRecurrings = recurrings.filter(
		(r) => r.active && r.type === 'saida' && ehDivida(r.category)
	);

	const forecastsToPay: DebtLine[] = forecasts
		.filter((g) => g.type === 'saida' && ehDivida(g.category) && previsaoNoMes(g, monthRef))
		.map((g) => {
			const occurrenceDate = g.frequency === 'mensal' ? `${monthRef}-${g.date.slice(-2)}` : g.date;
			return {
				id: `prev:${g.id}`,
				description: g.name,
				amount: g.amount,
				date: occurrenceDate,
				source: 'Previsão',
				actionable: true,
				ref: { type: 'simulacao', item: g, occurrenceDate }
			};
		});

	const recurringsToPay: DebtLine[] = debtRecurrings
		.filter((r) => recorrenteNoMes(r, monthRef) && statusNoMes(r, monthRef) === 'prevista')
		.map((r) => ({
			id: `rec:${r.id}`,
			description: r.name,
			amount: r.expectedAmount,
			date: dataDaOcorrencia(r, monthRef) ?? `${monthRef}-${String(r.dueDay).padStart(2, '0')}`,
			source: 'Recorrente',
			actionable: true,
			ref: { type: 'recorrente', recurring: r, monthRef }
		}));

	const recurringPaymentIds = new Set(
		debtRecurrings.flatMap((r) => Object.values(r.paymentsByMonth ?? {}))
	);

	const invoicesToPay: DebtLine[] = calcularEventosFatura({
		cards,
		transactions: transactions.filter((t) => !recurringPaymentIds.has(t.id)),
		today
	})
		.filter((ev) => ev.date.slice(0, 7) === monthRef)
		.map((ev) => ({
			id: `fat:${ev.cardId}:${ev.date}`,
			description: ev.name,
			amount: ev.amount,
			date: ev.date,
			source: 'Fatura' as const,
			actionable: true,
			ref: {
				type: 'fatura' as const,
				cardId: ev.cardId,
				invoiceReference: ev.invoiceReference,
				amount: ev.amount,
				dueDate: ev.date
			}
		}));

	const toPay = [...forecastsToPay, ...recurringsToPay, ...invoicesToPay];
	const transactionsById = new Map(transactions.map((t) => [t.id, t]));

	const paidRecurrings: DebtLine[] = debtRecurrings
		.filter((r) => recorrenteNoMes(r, monthRef) && statusNoMes(r, monthRef) === 'paga')
		.map((r) => {
			const paymentTransactionId = r.paymentsByMonth?.[monthRef];
			const transaction = paymentTransactionId ? transactionsById.get(paymentTransactionId) : undefined;
			return {
				id: `rec:${r.id}`,
				description: r.name,
				amount: transaction ? transaction.amount : r.expectedAmount,
				date:
					transaction?.date ??
					dataDaOcorrencia(r, monthRef) ??
					`${monthRef}-${String(r.dueDay).padStart(2, '0')}`,
				source: 'Recorrente' as const,
				actionable: true,
				ref: { type: 'recorrente' as const, recurring: r, monthRef, paymentTransactionId }
			};
		});

	const paidOneOffs: DebtLine[] = filtrarPorMes(transactions, month, year)
		.filter((t) => t.type === 'saida' && ehDivida(t.category) && !recurringPaymentIds.has(t.id))
		.map((t) => ({
			id: `txn:${t.id}`,
			description: t.description,
			amount: t.amount,
			date: t.date,
			source: 'Transação' as const,
			actionable: false,
			ref: null
		}));

	const paid = [...paidRecurrings, ...paidOneOffs];
	const sum = (lines: DebtLine[]) => lines.reduce((total, l) => total + l.amount, 0);
	return {
		toPay: [...toPay].sort(byDate),
		paid: [...paid].sort(byDate),
		totalToPay: sum(toPay),
		totalPaid: sum(paid)
	};
}

export function projetarCustoDividas(params: {
	recurrings: Recurring[];
	forecasts: Forecast[];
	split: IncomeSplit;
	month: number;
	year: number;
	horizons?: number[];
}): DebtCostHorizon[] {
	const { recurrings, forecasts, split, month, year } = params;
	const horizons = (params.horizons ?? [3, 6, 12]).filter((h) => h > 0);
	if (horizons.length === 0) return [];
	const maxMonths = Math.max(...horizons);
	const debtRecurrings = recurrings.filter(
		(r) => r.active && r.type === 'saida' && ehDivida(r.category)
	);
	const debtForecasts = forecasts.filter((g) => g.type === 'saida' && ehDivida(g.category));

	let accumulatedCost = 0;
	let bucketAccumulated = 0;
	const snapshots: DebtCostHorizon[] = [];
	for (let i = 0; i < maxMonths; i++) {
		const target = monthAt(year, month, i);
		const recurringsCost = debtRecurrings
			.filter((r) => recorrenteNoMes(r, target.monthRef))
			.reduce((total, r) => total + r.expectedAmount, 0);
		const forecastsCost = debtForecasts
			.filter((g) => previsaoNoMes(g, target.monthRef))
			.reduce((total, g) => total + g.amount, 0);
		accumulatedCost += recurringsCost + forecastsCost;
		bucketAccumulated += calcularDivisao({
			recurrings,
			forecasts,
			month: target.month,
			year: target.year,
			split
		}).debts;
		const months = i + 1;
		if (horizons.includes(months)) {
			snapshots.push({
				months,
				debtCost: accumulatedCost,
				bucketAccumulated,
				excess: Math.max(0, accumulatedCost - bucketAccumulated)
			});
		}
	}
	return snapshots;
}

export function calcularReservaAcumulada(accounts: Account[], balances: AccountBalance[]): number {
	const reserveIds = new Set(
		accounts
			.filter((c) => c.active && c.type === 'poupanca' && c.category === 'reserva')
			.map((c) => c.id)
	);
	return balances.filter((s) => reserveIds.has(s.account.id)).reduce((total, s) => total + s.balance, 0);
}

export function calcularEntradasProjetadas(
	transactions: Transaction[],
	month: number,
	year: number
): number {
	return filtrarPorMes(transactions, month, year)
		.filter((t) => t.type === 'entrada')
		.reduce((total, t) => total + t.amount, 0);
}
