export type AccountType = 'corrente' | 'poupanca';

export type AccountCategory = 'reserva' | 'objetivo';

/**
 * Conta referida por um lançamento. Não guarda saldo corrente.
 * `openingBalance` é a abertura, somada antes das linhas.
 */
export interface Account {
	id: string;
	type: AccountType;
	name: string;
	description: string;
	openingBalance: number;
	active: boolean;
	linkedAccountId?: string;
	category?: AccountCategory;
	createdAt: string;
}
