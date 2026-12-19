import type { Recurring } from './recurring';
export interface RecurringChanges {
    name?: string;
    expectedAmount?: number;
    category?: string;
    dueDay?: number;
    accountId?: string;
    cardId?: string | null;
    startsOn?: string;
    endsOn?: string | null;
    active?: boolean;
}
export declare function editRecurring(recurring: Recurring, changes: RecurringChanges): Recurring;
/**
 * só apaga recorrência sem pagamento lançado; histórico pago bloqueia e o caminho é desativar
 */
export declare function removeRecurring(recurring: Recurring): {
    removed: string;
};
