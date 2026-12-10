import { type PaymentInput } from '../occurrence/payment';
import type { TransactionCategory } from '../ledger/domain/transaction';
export type Frequency = 'once' | 'daily' | 'monthly';
export interface Forecast {
    id: string;
    name: string;
    amount: number;
    type: 'income' | 'expense';
    frequency: Frequency;
    weekdays?: number[];
    endsOn?: string;
    statusByDay?: Record<string, 'paid'>;
    paymentsByDay?: Record<string, string>;
    amountsByDay?: Record<string, number>;
    /** Data efetiva do pagamento, `YYYY-MM-DD`. Só existe em dia `paid`. */
    paidOnByDay?: Record<string, string>;
    /** Valor pago, magnitude em centavos. Só existe em dia `paid`, nunca expectativa. */
    paidAmountByDay?: Record<string, number>;
    excludedDates?: string[];
    date: string;
    category?: TransactionCategory;
}
export declare function amountOnDay(forecast: Forecast, date: string): number;
/** Ocorrência de calendário. Dia pago continua na série; dia excluído não. */
export declare function occursOnDay(forecast: Forecast, date: string): boolean;
/**
 * Entra no saldo projetado. Pontual vencida conta em `startsOn`.
 * Diário já pago não entra de novo.
 */
export declare function countsInProjection(forecast: Forecast, date: string, startsOn: string): boolean;
export declare function statusOnDay(forecast: Forecast, date: string, today: string): 'paid' | 'scheduled' | 'overdue' | null;
/** Diário fica de fora: não é um valor mensal único. */
export declare function occursInMonth(forecast: Forecast, monthRef: string): boolean;
export declare function excludeOccurrence(forecast: Forecast, date: string): Forecast;
export declare function setDayAmount(forecast: Forecast, date: string, amount: number): Forecast;
export declare function applyToSeries(original: Forecast, edited: Forecast): Forecast;
export declare function markDayPaid(forecast: Forecast, date: string, payment: PaymentInput): Forecast;
export declare function revertDay(forecast: Forecast, date: string): Forecast;
export declare function unlinkForecastPayment(forecasts: Forecast[], transactionId: string): Forecast[];
