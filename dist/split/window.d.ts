import type { Card } from '../card/card';
import type { Forecast } from '../forecast/forecast';
import type { Account } from '../ledger/domain/account';
import type { Transaction } from '../ledger/domain/transaction';
import type { Recurring } from '../recurring/recurring';
export interface CycleWindow {
    start: string;
    end: string;
}
export interface CycleDebtLine {
    id: string;
    kind: 'payable' | 'paid';
    date: string;
    amount: number;
    description: string;
}
export interface CycleDebts {
    total: number;
    ceiling: number;
    excess: number;
    lines: CycleDebtLine[];
}
export interface CycleReserve {
    contributed: number;
    ceiling: number;
    excess: number;
}
/**
 * Dívidas do ciclo: cada mês civil da janela entra pelo uso de dívidas e as
 * linhas são recortadas pela janela. Um pagamento vinculado a recorrência vale
 * uma vez só, mesmo quando o mês civil e a data do pagamento caem em meses
 * diferentes.
 */
export declare function debtsInCycle(input: {
    recurrings: Recurring[];
    forecasts: Forecast[];
    cards: Card[];
    transactions: Transaction[];
    income: number;
    percent: number;
    window: CycleWindow;
    today: string;
}): CycleDebts;
/** Aportes do ciclo: transferências que entraram em conta de reserva. */
export declare function reserveInCycle(input: {
    accounts: Account[];
    transactions: Transaction[];
    income: number;
    percent: number;
    window: CycleWindow;
}): CycleReserve;
