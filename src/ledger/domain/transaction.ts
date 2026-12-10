export type TransactionType =
	| 'entrada'
	| 'saida'
	| 'transferencia'
	| 'pagamento-fatura'
	| 'gasto-cartao';

export type TransactionCategory =
	| 'salario'
	| 'freelance'
	| 'rendimentos'
	| 'alimentacao'
	| 'mercado'
	| 'farmacia'
	| 'transporte'
	| 'saude'
	| 'lazer'
	| 'educacao'
	| 'moradia'
	| 'contas'
	| 'assinaturas'
	| 'investimento'
	| 'poupanca'
	| 'transferencia'
	| 'cartao-credito'
	| 'divida'
	| 'impostos'
	| 'outros';

export interface Installment {
	current: number;
	total: number;
}

/** Linha do razão. O valor é a magnitude em centavos, sempre não negativa. */
export interface Transaction {
	id: string;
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
	createdAt: string;
}
