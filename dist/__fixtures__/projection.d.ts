import { type Card } from '../card/card';
import type { Forecast } from '../forecast/forecast';
import type { Account } from '../ledger/domain/account';
import type { Transaction } from '../ledger/domain/transaction';
import { type Recurring } from '../recurring/recurring';
export declare const CHECKING_ACCOUNT_ID = "acc_checking";
export declare const SAVINGS_ACCOUNT_ID = "acc_savings";
export declare const CARD_ID = "card_nubank";
export declare const LATE_CARD_ID = "card_late";
export declare const projectionAccounts: Account[];
/** Fecha dia 20 e vence dia 25: a fatura de março cai dentro do horizonte. */
export declare const projectionCard: Card;
/** Fecha dia 28 e vence dia 5: a fatura de março vence em abril. */
export declare const lateCard: Card;
export declare const internet: Recurring;
export declare const rent: Recurring;
/** Venceu em fevereiro; o dia 18 de março está no horizonte e fora da vigência. */
export declare const expiredGym: Recurring;
/** Só começa em 20 de março; o dia 15 de março está no horizonte e antes do início. */
export declare const futureSubscription: Recurring;
/** Conta poupança: não entra na projeção de caixa. */
export declare const savingsGoal: Recurring;
export declare const repair: Forecast;
export declare const healthPlan: Forecast;
export declare const cardPurchase: Transaction;
export declare const freelanceIncome: Transaction;
export declare const salaryIncome: Transaction;
/** Saída da conta poupança: fora do caixa projetado. */
export declare const savingsTransfer: Transaction;
export declare const projectionRecurrings: Recurring[];
export declare const projectionForecasts: Forecast[];
export declare const projectionTransactions: Transaction[];
export declare const projectionStartsOn = "2026-03-10";
export declare const projectionHorizonDays = 20;
export declare const projectionParams: {
    currentBalance: number;
    transactions: Transaction[];
    accounts: Account[];
    startsOn: string;
    horizonDays: number;
    recurrings: Recurring[];
    cards: Card[];
    forecasts: Forecast[];
};
/**
 * Oráculo dos dias do cenário acima. Dia sem evento continua na série com o
 * saldo anterior; só estes carregam lançamento.
 */
export declare const expectedProjectionDays: Record<string, {
    projectedBalance: number;
    events: string[];
}>;
/** Data e valor do ponto mais baixo do horizonte: o saldo fica negativo no meio. */
export declare const projectionLowestDay: {
    date: string;
    projectedBalance: number;
};
/** Dias com evento no horizonte de 20 dias. */
export declare const expectedDaysWithEvents: string[];
/**
 * Cartão que fecha dia 28 e vence dia 5: a fatura de março vence em 5 de abril,
 * um mês depois da referência. Uma competência que devolvesse `null` para o mês
 * do vencimento perderia o evento e subiria o saldo.
 */
export declare const lateCardPurchase: Transaction;
/** Fatura de janeiro, vencida em 5 de fevereiro: entra no primeiro dia da janela. */
export declare const lateCardOverduePurchase: Transaction;
export declare const lateCardParams: {
    currentBalance: number;
    transactions: Transaction[];
    accounts: Account[];
    startsOn: string;
    horizonDays: number;
    cards: Card[];
};
/** A vencida desloca para o início da janela; a de março vence em abril. */
export declare const expectedLateCardDays: Record<string, {
    projectedBalance: number;
    events: string[];
}>;
