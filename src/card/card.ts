import { advanceMonth, utcDate, daysInMonth, parts } from '../calendar';
import { Money } from '../ledger/domain/money';
import { DomainError } from '../ledger/domain/error';
import type { Category } from '../categories/catalog';
import { recordEntry } from '../ledger/domain/record-entry';
import type { TransactionCategory, Transaction } from '../ledger/domain/transaction';

export const CURRENT_INVOICE_ADJUSTMENT_DESCRIPTION = 'Saldo inicial da fatura';
export const BASE_INVOICE_VALUE_DESCRIPTION = 'Valor base da fatura';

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

export function createCard(input: NewCard): Card {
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

export function invoiceReferenceFor(date: string, card: Card): string {
	const { year, month, day } = parts(date);
	const reference = `${year}-${String(month).padStart(2, '0')}`;
	if (day > card.closingDay) return advanceMonth(reference, 1);
	return reference;
}

export function advanceReference(reference: string, months: number): string {
	return advanceMonth(reference, months);
}

export function nextReference(reference: string): string {
	return advanceMonth(reference, 1);
}

export function currentReference(card: Card, today: string): string {
	return invoiceReferenceFor(today, card);
}

export function listReferences(today: string): string[] {
	const currentMonth = today.slice(0, 7);
	const refs: string[] = [];
	for (let i = -6; i <= 2; i++) refs.push(advanceMonth(currentMonth, i));
	return refs;
}

/**
 * Vencimento no mês da referência, ou no seguinte quando o dia de vencimento
 * não passa do fechamento. Dia maior que o mês cai no último dia desse mês.
 */
export function dueDateFor(card: Card, reference: string): string {
	let target = reference;
	if (card.dueDay <= card.closingDay) target = advanceMonth(reference, 1);
	const [year, month] = target.split('-').map(Number);
	const day = Math.min(card.dueDay, daysInMonth(year, month));
	return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function registerPurchase(input: {
	id: string;
	createdAt: string;
	card: Card;
	date: string;
	description: string;
	amount: number;
	category: TransactionCategory;
	catalog?: Category[];
}): Transaction {
	return recordEntry(
		{
			id: input.id,
			createdAt: input.createdAt,
			date: input.date,
			description: input.description,
			type: 'card-expense',
			amount: input.amount,
			category: input.category,
			accountId: input.card.id,
			cardId: input.card.id,
			invoiceReference: invoiceReferenceFor(input.date, input.card)
		},
		input.catalog
	);
}

export function registerInstallmentPurchase(input: {
	groupId: string;
	ids: string[];
	createdAt: string;
	card: Card;
	date: string;
	description: string;
	totalAmount: number;
	totalInstallments: number;
	category: TransactionCategory;
	catalog?: Category[];
}): Transaction[] {
	if (input.ids.length !== input.totalInstallments) {
		throw new DomainError('installment_ids_missing');
	}
	const total = input.totalInstallments;
	const totalAmount = Money.from(input.totalAmount).value;
	const installmentAmount = Math.floor(totalAmount / total);
	const first = invoiceReferenceFor(input.date, input.card);
	let remaining = totalAmount;
	return input.ids.map((id, index) => {
		const last = index === total - 1;
		const amount = last ? remaining : installmentAmount;
		remaining -= amount;
		const line = recordEntry(
			{
				id,
				createdAt: input.createdAt,
				date: input.date,
				description: input.description,
				type: 'card-expense',
				amount,
				category: input.category,
				accountId: input.card.id,
				cardId: input.card.id,
				invoiceReference: advanceReference(first, index)
			},
			input.catalog
		);
		line.installment = { current: index + 1, total };
		line.installmentGroupId = input.groupId;
		return line;
	});
}

export function registerOngoingInstallments(input: {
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
	catalog?: Category[];
}): Transaction[] {
	if (input.ids.length !== input.remainingInstallments) {
		throw new DomainError('installment_ids_missing');
	}
	const totalInstallments = input.totalInstallments ?? input.remainingInstallments;
	const firstInstallment = totalInstallments - input.remainingInstallments + 1;
	const baseReference = input.baseReference ?? currentReference(input.card, input.today);
	return input.ids.map((id, index) => {
		const line = recordEntry(
			{
				id,
				createdAt: input.createdAt,
				date: input.today,
				description: input.description,
				type: 'card-expense',
				amount: input.installmentAmount,
				category: input.category,
				accountId: input.card.id,
				cardId: input.card.id,
				invoiceReference: advanceReference(baseReference, index + 1)
			},
			input.catalog
		);
		line.installment = { current: firstInstallment + index, total: totalInstallments };
		line.installmentGroupId = input.groupId;
		return line;
	});
}

export function payInvoice(input: {
	id: string;
	createdAt: string;
	card: Card;
	accountId: string;
	date: string;
	amount: number;
	invoiceReference: string;
}): Transaction {
	return recordEntry({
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

export function findBaseValue(
	cardId: string,
	transactions: Transaction[],
	reference: string
): Transaction | undefined {
	return transactions.find(
		(t) =>
			t.cardId === cardId &&
			t.invoiceReference === reference &&
			t.description === BASE_INVOICE_VALUE_DESCRIPTION &&
			(t.type === 'card-expense' || t.type === 'invoice-payment')
	);
}

export function createBaseValue(input: {
	id: string;
	createdAt: string;
	card: Card;
	reference: string;
	amount: number;
}): Transaction {
	return recordEntry({
		id: input.id,
		createdAt: input.createdAt,
		date: `${input.reference}-01`,
		description: BASE_INVOICE_VALUE_DESCRIPTION,
		type: 'card-expense',
		amount: input.amount,
		category: 'credit-card',
		accountId: input.card.id,
		cardId: input.card.id,
		invoiceReference: input.reference
	});
}

export function findCurrentInvoiceAdjustment(
	card: Card,
	transactions: Transaction[],
	today: string
): Transaction | undefined {
	const reference = currentReference(card, today);
	return transactions.find(
		(t) =>
			t.cardId === card.id &&
			t.invoiceReference === reference &&
			t.type === 'card-expense' &&
			t.description === CURRENT_INVOICE_ADJUSTMENT_DESCRIPTION
	);
}

export function createCurrentInvoiceAdjustment(input: {
	id: string;
	createdAt: string;
	today: string;
	card: Card;
	amount: number;
}): Transaction {
	return recordEntry({
		id: input.id,
		createdAt: input.createdAt,
		date: input.today,
		description: CURRENT_INVOICE_ADJUSTMENT_DESCRIPTION,
		type: 'card-expense',
		amount: input.amount,
		category: 'credit-card',
		accountId: input.card.id,
		cardId: input.card.id,
		invoiceReference: currentReference(input.card, input.today)
	});
}

/** Linhas e totais de uma fatura. Só depende dos lançamentos, não de `today`. */
function invoiceLines(
	cardId: string,
	transactions: Transaction[],
	reference: string
): Pick<Invoice, 'expenses' | 'payments' | 'totalExpenses' | 'totalPayments' | 'balance'> {
	const expenses = transactions.filter(
		(t) => t.cardId === cardId && t.invoiceReference === reference && t.type === 'card-expense'
	);
	const payments = transactions.filter(
		(t) => t.cardId === cardId && t.invoiceReference === reference && t.type === 'invoice-payment'
	);
	const totalExpenses = expenses.reduce((acc, t) => acc + t.amount, 0);
	const totalPayments = payments.reduce((acc, t) => acc + t.amount, 0);
	return { expenses, payments, totalExpenses, totalPayments, balance: totalExpenses - totalPayments };
}

/** Referências que já têm lançamento do cartão, sem repetição e em ordem. */
function referencesWithEntries(card: Card, transactions: Transaction[]): string[] {
	const references = new Set<string>();
	for (const t of transactions) {
		if (t.cardId === card.id && t.invoiceReference) references.add(t.invoiceReference);
	}
	return [...references].sort();
}

/**
 * Limite comprometido: soma dos saldos de todas as faturas com lançamento,
 * nunca negativa. Parcelas futuras entram enquanto não houver pagamento, como
 * em `generateSummary`. Não olha o fechamento, então não precisa de `today`.
 */
export function usedLimitFor(card: Card, transactions: Transaction[]): number {
	const total = referencesWithEntries(card, transactions).reduce(
		(acc, reference) => acc + invoiceLines(card.id, transactions, reference).balance,
		0
	);
	return Math.max(0, total);
}

/** No dia de fechamento a fatura já está fechada: `hoje >= data de fechamento`. */
export function generateInvoice(
	card: Card,
	transactions: Transaction[],
	reference: string,
	today: string
): Invoice {
	const lines = invoiceLines(card.id, transactions, reference);
	const [refYear, refMonth] = reference.split('-').map(Number);
	const closingDate = utcDate(refYear, refMonth, card.closingDay);
	const base = findBaseValue(card.id, transactions, reference);
	const expectedAmount = base
		? base.type === 'invoice-payment'
			? -base.amount
			: base.amount
		: undefined;
	return {
		cardId: card.id,
		reference,
		expenses: lines.expenses,
		payments: lines.payments,
		totalExpenses: lines.totalExpenses,
		totalPayments: lines.totalPayments,
		balance: lines.balance,
		closed: today >= closingDate,
		dueDate: dueDateFor(card, reference),
		expectedAmount
	};
}

export function generateSummary(card: Card, transactions: Transaction[], today: string): CardSummary {
	const cardTransactions = transactions.filter((t) => t.cardId === card.id);
	const currentRef = currentReference(card, today);
	const references = [
		...new Set(cardTransactions.map((t) => t.invoiceReference).filter((ref): ref is string => Boolean(ref)))
	];
	if (!references.includes(currentRef)) references.push(currentRef);
	references.sort();
	const invoices = references.map((ref) => generateInvoice(card, transactions, ref, today));
	const currentInvoice =
		invoices.find((f) => f.reference === currentRef) ?? generateInvoice(card, transactions, currentRef, today);
	const usedLimit = usedLimitFor(card, transactions);
	return {
		card,
		usedLimit,
		availableLimit: card.limit - usedLimit,
		currentInvoice,
		invoices
	};
}
