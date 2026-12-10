import type { AccountCategory, Account, AccountType } from '../ledger/domain/account';
import { registrarLinha } from '../ledger/domain/record-entry';
import type { Transaction } from '../ledger/domain/transaction';

export function poupancasVinculadas(accounts: Account[], checkingId: string): Account[] {
	return accounts.filter(
		(account) => account.active && account.type === 'poupanca' && account.linkedAccountId === checkingId
	);
}

export function poupancaDoProposito(
	accounts: Account[],
	checkingId: string,
	purpose: AccountCategory
): Account | undefined {
	return poupancasVinculadas(accounts, checkingId).find((account) => account.category === purpose);
}

export interface AccountOpening {
	id: string;
	createdAt: string;
	today: string;
	type: AccountType;
	name: string;
	description: string;
	openingBalance: number;
	linkedAccountId?: string;
	category?: AccountCategory;
	entryId?: string;
}

export function abrirConta(input: AccountOpening): { account: Account; entry?: Transaction } {
	const account: Account = {
		id: input.id,
		type: input.type,
		name: input.name,
		description: input.description,
		openingBalance: 0,
		active: true,
		createdAt: input.createdAt
	};
	if (input.type === 'poupanca' && input.linkedAccountId) {
		account.linkedAccountId = input.linkedAccountId;
	}
	if (input.type === 'poupanca' && input.category) account.category = input.category;

	if (input.openingBalance <= 0 || !input.entryId) {
		return { account };
	}

	if (input.linkedAccountId && input.type === 'poupanca') {
		return {
			account,
			entry: registrarLinha({
				id: input.entryId,
				createdAt: input.createdAt,
				date: input.today,
				description: `Depósito inicial de ${input.name}`,
				type: 'transferencia',
				amount: input.openingBalance,
				category: 'investimento',
				accountId: input.linkedAccountId,
				destinationAccountId: input.id
			})
		};
	}

	return {
		account,
		entry: registrarLinha({
			id: input.entryId,
			createdAt: input.createdAt,
			date: input.today,
			description: `Saldo inicial de ${input.name}`,
			type: 'entrada',
			amount: input.openingBalance,
			category: 'outros',
			accountId: input.id
		})
	};
}
