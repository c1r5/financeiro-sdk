import { assertKnownCategory, CATEGORIES, type Category } from '../../categories/catalog';
import { CivilDate } from './civil-date';
import { Money } from './money';
import type { TransactionCategory, Installment, TransactionType, Transaction } from './transaction';

export interface NewEntry {
	id: string;
	createdAt: string;
	date: string;
	description: string;
	type: TransactionType;
	amount: number;
	category: TransactionCategory;
	accountId: string;
	destinationAccountId?: string;
	cardId?: string;
	invoiceReference?: string;
	installment?: Installment;
	installmentGroupId?: string;
}

export function recordEntry(params: NewEntry, catalog: Category[] = CATEGORIES): Transaction {
	const transaction: Transaction = {
		id: params.id,
		date: CivilDate.from(params.date).value,
		description: params.description,
		type: params.type,
		amount: Money.from(params.amount).value,
		category: assertKnownCategory(params.category, catalog),
		accountId: params.accountId,
		createdAt: params.createdAt
	};
	if (params.destinationAccountId !== undefined) transaction.destinationAccountId = params.destinationAccountId;
	if (params.cardId !== undefined) transaction.cardId = params.cardId;
	if (params.invoiceReference !== undefined) transaction.invoiceReference = params.invoiceReference;
	if (params.installment !== undefined) transaction.installment = params.installment;
	if (params.installmentGroupId !== undefined) {
		transaction.installmentGroupId = params.installmentGroupId;
	}
	return transaction;
}
