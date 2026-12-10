import { type Card } from '../card/card';
import type { Account } from '../ledger/domain/account';
import type { Transaction } from '../ledger/domain/transaction';
import { type Forecast } from '../forecast/forecast';
import { type Recurring } from '../recurring/recurring';
export declare const JANELA_GASTO_DIARIO_PADRAO = 60;
export declare const HORIZONTE_PROXIMA_ENTRADA_DIAS = 62;
export interface ProjectionEvent {
    name: string;
    amount: number;
    type: 'income' | 'expense';
    simulated?: boolean;
}
export interface ProjectedDay {
    date: string;
    projectedBalance: number;
    events: ProjectionEvent[];
}
export interface NextIncomeEvent {
    date: string;
    name: string;
    amount: number;
}
export interface CrunchDate {
    date: string | null;
    comfortableDays: number | null;
    dailyReductionNeeded: number;
}
export interface InvoiceEvent {
    date: string;
    name: string;
    amount: number;
    cardId: string;
    invoiceReference: string;
}
export declare function projetarSaldo(params: {
    currentBalance: number;
    transactions: Transaction[];
    accounts: Account[];
    startsOn: string;
    horizonDays: number;
    recurrings?: Recurring[];
    cards?: Card[];
    forecasts?: Forecast[];
    retroactiveDays?: number;
}): ProjectedDay[];
export declare function calcularEventosFatura(params: {
    cards: Card[];
    transactions: Transaction[];
    today: string;
    endDateStr?: string;
}): InvoiceEvent[];
export declare function calcularGastoDiarioDisponivel(days: ProjectedDay[], safetyMargin?: number): number[];
export declare function limiteDiarioSustentavel(days: ProjectedDay[], nextIncomeIndex: number, safetyMargin: number): number;
export declare function calcularDataDoAperto(params: {
    days: ProjectedDay[];
    nextIncomeIndex: number;
    currentPace: number;
    dailyLimit: number;
    safetyMargin: number;
}): CrunchDate;
export declare function aplicarGastoHipotetico(days: ProjectedDay[], amount: number, startIndex?: number): ProjectedDay[];
export declare function resumirFluxo(days: ProjectedDay[]): {
    income: number;
    expense: number;
};
export declare function limiteGastoDiario(income: number, expense: number, daysInMonth: number): number;
export declare function proximaEntradaRelevante(days: ProjectedDay[]): NextIncomeEvent | null;
export declare function saldoDisponivelAteData(days: ProjectedDay[], date: string): number;
export declare function fluxoRealNoDia(params: {
    transactions: Transaction[];
    accounts: Account[];
    date: string;
}): {
    income: number;
    expense: number;
};
export declare function calcularGastoAvulsoMedioDiario(params: {
    transactions: Transaction[];
    accounts: Account[];
    recurrings: Recurring[];
    endsOn: string;
    windowDays: number;
}): number;
