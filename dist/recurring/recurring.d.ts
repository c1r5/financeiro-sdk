import type { TransactionCategory, Transaction } from '../ledger/domain/transaction';
export interface Recurring {
    id: string;
    name: string;
    category: TransactionCategory;
    type: 'income' | 'expense';
    expectedAmount: number;
    dueDay: number;
    startsOn: string;
    endsOn?: string;
    accountId: string;
    cardId?: string;
    active: boolean;
    statusByMonth: Record<string, 'scheduled' | 'paid'>;
    paymentsByMonth?: Record<string, string>;
    createdAt: string;
}
export declare function criarRecorrente(input: {
    id: string;
    createdAt: string;
    name: string;
    category: TransactionCategory;
    type: 'income' | 'expense';
    expectedAmount: number;
    dueDay: number;
    startsOn: string;
    endsOn?: string;
    accountId: string;
    cardId?: string;
}): Recurring;
export declare function statusNoMes(recurring: Recurring, monthRef: string): 'scheduled' | 'paid';
export declare function marcarComoPaga(recurring: Recurring, monthRef: string, transactionId: string): Recurring;
export declare function marcarComoPrevista(recurring: Recurring, monthRef: string): Recurring;
/** `null` quando o mês não tem o dia (31 em fevereiro). */
export declare function dataDaOcorrencia(recurring: Recurring, monthRef: string): string | null;
export declare function aplicavelNoMes(recurring: Recurring, monthRef: string): boolean;
export declare function listarPendentesNoMes(recurrings: Recurring[], monthRef: string): Recurring[];
export declare function desvincularPagamento(recurrings: Recurring[], transactionId: string): Recurring[];
/**
 * Mês já `paga` sem ponteiro ganha o id quando existe exatamente uma linha
 * compatível. Zero ou mais de um candidato deixa o mês sem ponteiro.
 */
export declare function vincularPagamentosUnicos(recurrings: Recurring[], transactions: Transaction[]): Recurring[];
