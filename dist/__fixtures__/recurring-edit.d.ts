import { type Recurring } from '../recurring/recurring';
/**
 * Aluguel com dois pagamentos reais, novembro e dezembro, cada um com o valor
 * da época. O reajuste de janeiro não pode reescrever nenhum dos dois.
 */
export declare const rentPaidTwice: Recurring;
/** Aluguel vigente em março de 2026, ainda sem pagamento no mês. */
export declare const rentDueInMarch: Recurring;
/** Mensalidade no dia 31: abril não tem o dia e por isso não tem ocorrência. */
export declare const subscriptionOnDay31: Recurring;
