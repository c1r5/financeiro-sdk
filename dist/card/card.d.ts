import type { TransactionCategory, Transaction } from '../ledger/domain/transaction';
export declare const DESCRICAO_AJUSTE_FATURA_ATUAL = "Saldo inicial da fatura";
export declare const DESCRICAO_VALOR_BASE_FATURA = "Valor base da fatura";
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
export declare function criarCartao(input: NewCard): Card;
export declare function calcularFaturaReferencia(date: string, card: Card): string;
export declare function avancarReferencia(reference: string, months: number): string;
export declare function proximaReferencia(reference: string): string;
export declare function referenciaAtual(card: Card, today: string): string;
export declare function listarReferencias(today: string): string[];
/**
 * Vencimento no mês da referência, ou no seguinte quando o dia de vencimento
 * não passa do fechamento. Dia maior que o mês cai no último dia desse mês.
 */
export declare function calcularVencimento(card: Card, reference: string): string;
export declare function registrarGasto(input: {
    id: string;
    createdAt: string;
    card: Card;
    date: string;
    description: string;
    amount: number;
    category: TransactionCategory;
}): Transaction;
export declare function registrarGastoParcelado(input: {
    groupId: string;
    ids: string[];
    createdAt: string;
    card: Card;
    date: string;
    description: string;
    totalAmount: number;
    totalInstallments: number;
    category: TransactionCategory;
}): Transaction[];
export declare function registrarParcelamentoEmAndamento(input: {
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
}): Transaction[];
export declare function registrarPagamento(input: {
    id: string;
    createdAt: string;
    card: Card;
    accountId: string;
    date: string;
    amount: number;
    invoiceReference: string;
}): Transaction;
export declare function encontrarValorBase(cardId: string, transactions: Transaction[], reference: string): Transaction | undefined;
export declare function criarValorBase(input: {
    id: string;
    createdAt: string;
    card: Card;
    reference: string;
    amount: number;
}): Transaction;
export declare function encontrarAjusteFaturaAtual(card: Card, transactions: Transaction[], today: string): Transaction | undefined;
export declare function criarAjusteFaturaAtual(input: {
    id: string;
    createdAt: string;
    today: string;
    card: Card;
    amount: number;
}): Transaction;
/** No dia de fechamento a fatura já está fechada: `hoje >= data de fechamento`. */
export declare function gerarFatura(card: Card, transactions: Transaction[], reference: string, today: string): Invoice;
export declare function gerarResumo(card: Card, transactions: Transaction[], today: string): CardSummary;
