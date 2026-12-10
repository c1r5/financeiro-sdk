import { avancarMes, dataUtc, diasNoMes, partes } from '../calendar';
import { Money } from '../ledger/domain/money';
import { DomainError } from '../ledger/domain/error';
import { registrarLinha } from '../ledger/domain/record-entry';
import type { TransactionCategory, Transaction } from '../ledger/domain/transaction';

export const DESCRICAO_AJUSTE_FATURA_ATUAL = 'Saldo inicial da fatura';
export const DESCRICAO_VALOR_BASE_FATURA = 'Valor base da fatura';

export interface Card {
	id: string;
	name: string;
	limit: number;
	closingDay: number;
	dueDay: number;
	color: string;
	active: boolean;
	createdAt: string;
}

export interface Invoice {
	cardId: string;
	reference: string;
	expenses: Transaction[];
	payments: Transaction[];
	totalExpenses: number;
	totalPayments: number;
	balance: number;
	closed: boolean;
	dueDate: string;
	expectedAmount?: number;
}

export interface CardSummary {
	card: Card;
	usedLimit: number;
	availableLimit: number;
	currentInvoice: Invoice;
	invoices: Invoice[];
}

export interface NewCard {
	id: string;
	createdAt: string;
	name: string;
	limit: number;
	closingDay: number;
	dueDay: number;
	color: string;
}

export function criarCartao(input: NewCard): Card {
	return {
		id: input.id,
		name: input.name,
		limit: Money.from(input.limit).value,
		closingDay: input.closingDay,
		dueDay: input.dueDay,
		color: input.color,
		active: true,
		createdAt: input.createdAt
	};
}

export function calcularFaturaReferencia(date: string, card: Card): string {
	const { year, month, day } = partes(date);
	const reference = `${year}-${String(month).padStart(2, '0')}`;
	if (day > card.closingDay) return avancarMes(reference, 1);
	return reference;
}

export function avancarReferencia(reference: string, months: number): string {
	return avancarMes(reference, months);
}

export function proximaReferencia(reference: string): string {
	return avancarMes(reference, 1);
}

export function referenciaAtual(card: Card, today: string): string {
	return calcularFaturaReferencia(today, card);
}

export function listarReferencias(today: string): string[] {
	const currentMonth = today.slice(0, 7);
	const refs: string[] = [];
	for (let i = -6; i <= 2; i++) refs.push(avancarMes(currentMonth, i));
	return refs;
}

/**
 * Vencimento no mês da referência, ou no seguinte quando o dia de vencimento
 * não passa do fechamento. Dia maior que o mês cai no último dia desse mês.
 */
export function calcularVencimento(card: Card, reference: string): string {
	let target = reference;
	if (card.dueDay <= card.closingDay) target = avancarMes(reference, 1);
	const [year, month] = target.split('-').map(Number);
	const day = Math.min(card.dueDay, diasNoMes(year, month));
	return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function registrarGasto(input: {
	id: string;
	createdAt: string;
	card: Card;
	date: string;
	description: string;
	amount: number;
	category: TransactionCategory;
}): Transaction {
	return registrarLinha({
		id: input.id,
		createdAt: input.createdAt,
		date: input.date,
		description: input.description,
		type: 'card-expense',
		amount: input.amount,
		category: input.category,
		accountId: input.card.id,
		cardId: input.card.id,
		invoiceReference: calcularFaturaReferencia(input.date, input.card)
	});
}

export function registrarGastoParcelado(input: {
	groupId: string;
	ids: string[];
	createdAt: string;
	card: Card;
	date: string;
	description: string;
	totalAmount: number;
	totalInstallments: number;
	category: TransactionCategory;
}): Transaction[] {
	if (input.ids.length !== input.totalInstallments) {
		throw new DomainError('installment_ids_missing');
	}
	const total = input.totalInstallments;
	const totalAmount = Money.from(input.totalAmount).value;
	const installmentAmount = Math.floor(totalAmount / total);
	const first = calcularFaturaReferencia(input.date, input.card);
	let remaining = totalAmount;
	return input.ids.map((id, index) => {
		const last = index === total - 1;
		const amount = last ? remaining : installmentAmount;
		remaining -= amount;
		const line = registrarLinha({
			id,
			createdAt: input.createdAt,
			date: input.date,
			description: input.description,
			type: 'card-expense',
			amount,
			category: input.category,
			accountId: input.card.id,
			cardId: input.card.id,
			invoiceReference: avancarReferencia(first, index)
		});
		line.installment = { current: index + 1, total };
		line.installmentGroupId = input.groupId;
		return line;
	});
}

export function registrarParcelamentoEmAndamento(input: {
	groupId: string;
	ids: string[];
	createdAt: string;
	today: string;
	card: Card;
	description: string;
	installmentAmount: number;
	category: TransactionCategory;
	remainingInstallments: number;
	totalInstallments?: number;
	baseReference?: string;
}): Transaction[] {
	if (input.ids.length !== input.remainingInstallments) {
		throw new DomainError('installment_ids_missing');
	}
	const totalInstallments = input.totalInstallments ?? input.remainingInstallments;
	const firstInstallment = totalInstallments - input.remainingInstallments + 1;
	const baseReference = input.baseReference ?? referenciaAtual(input.card, input.today);
	return input.ids.map((id, index) => {
		const line = registrarLinha({
			id,
			createdAt: input.createdAt,
			date: input.today,
			description: input.description,
			type: 'card-expense',
			amount: input.installmentAmount,
			category: input.category,
			accountId: input.card.id,
			cardId: input.card.id,
			invoiceReference: avancarReferencia(baseReference, index + 1)
		});
		line.installment = { current: firstInstallment + index, total: totalInstallments };
		line.installmentGroupId = input.groupId;
		return line;
	});
}

export function registrarPagamento(input: {
	id: string;
	createdAt: string;
	card: Card;
	accountId: string;
	date: string;
	amount: number;
	invoiceReference: string;
}): Transaction {
	return registrarLinha({
		id: input.id,
		createdAt: input.createdAt,
		date: input.date,
		description: `Pgto fatura ${input.card.name} - ${input.invoiceReference}`,
		type: 'invoice-payment',
		amount: input.amount,
		category: 'credit-card',
		accountId: input.accountId,
		cardId: input.card.id,
		invoiceReference: input.invoiceReference
	});
}

export function encontrarValorBase(
	cardId: string,
	transactions: Transaction[],
	reference: string
): Transaction | undefined {
	return transactions.find(
		(t) =>
			t.cardId === cardId &&
			t.invoiceReference === reference &&
			t.description === DESCRICAO_VALOR_BASE_FATURA &&
			(t.type === 'card-expense' || t.type === 'invoice-payment')
	);
}

export function criarValorBase(input: {
	id: string;
	createdAt: string;
	card: Card;
	reference: string;
	amount: number;
}): Transaction {
	return registrarLinha({
		id: input.id,
		createdAt: input.createdAt,
		date: `${input.reference}-01`,
		description: DESCRICAO_VALOR_BASE_FATURA,
		type: 'card-expense',
		amount: input.amount,
		category: 'credit-card',
		accountId: input.card.id,
		cardId: input.card.id,
		invoiceReference: input.reference
	});
}

export function encontrarAjusteFaturaAtual(
	card: Card,
	transactions: Transaction[],
	today: string
): Transaction | undefined {
	const reference = referenciaAtual(card, today);
	return transactions.find(
		(t) =>
			t.cardId === card.id &&
			t.invoiceReference === reference &&
			t.type === 'card-expense' &&
			t.description === DESCRICAO_AJUSTE_FATURA_ATUAL
	);
}

export function criarAjusteFaturaAtual(input: {
	id: string;
	createdAt: string;
	today: string;
	card: Card;
	amount: number;
}): Transaction {
	return registrarLinha({
		id: input.id,
		createdAt: input.createdAt,
		date: input.today,
		description: DESCRICAO_AJUSTE_FATURA_ATUAL,
		type: 'card-expense',
		amount: input.amount,
		category: 'credit-card',
		accountId: input.card.id,
		cardId: input.card.id,
		invoiceReference: referenciaAtual(input.card, input.today)
	});
}

/** No dia de fechamento a fatura já está fechada: `hoje >= data de fechamento`. */
export function gerarFatura(
	card: Card,
	transactions: Transaction[],
	reference: string,
	today: string
): Invoice {
	const expenses = transactions.filter(
		(t) => t.cardId === card.id && t.invoiceReference === reference && t.type === 'card-expense'
	);
	const payments = transactions.filter(
		(t) =>
			t.cardId === card.id &&
			t.invoiceReference === reference &&
			t.type === 'invoice-payment'
	);
	const totalExpenses = expenses.reduce((acc, t) => acc + t.amount, 0);
	const totalPayments = payments.reduce((acc, t) => acc + t.amount, 0);
	const [refYear, refMonth] = reference.split('-').map(Number);
	const closingDate = dataUtc(refYear, refMonth, card.closingDay);
	const base = encontrarValorBase(card.id, transactions, reference);
	const expectedAmount = base
		? base.type === 'invoice-payment'
			? -base.amount
			: base.amount
		: undefined;
	return {
		cardId: card.id,
		reference,
		expenses,
		payments,
		totalExpenses,
		totalPayments,
		balance: totalExpenses - totalPayments,
		closed: today >= closingDate,
		dueDate: calcularVencimento(card, reference),
		expectedAmount
	};
}

export function gerarResumo(card: Card, transactions: Transaction[], today: string): CardSummary {
	const cardTransactions = transactions.filter((t) => t.cardId === card.id);
	const currentRef = referenciaAtual(card, today);
	const references = [
		...new Set(cardTransactions.map((t) => t.invoiceReference).filter((ref): ref is string => Boolean(ref)))
	];
	if (!references.includes(currentRef)) references.push(currentRef);
	references.sort();
	const invoices = references.map((ref) => gerarFatura(card, transactions, ref, today));
	const currentInvoice =
		invoices.find((f) => f.reference === currentRef) ?? gerarFatura(card, transactions, currentRef, today);
	const usedLimit = Math.max(
		0,
		invoices.reduce((acc, f) => acc + f.balance, 0)
	);
	return {
		card,
		usedLimit,
		availableLimit: card.limit - usedLimit,
		currentInvoice,
		invoices
	};
}
