import { type Recurring } from './recurring';
export declare function editRecurring(recurring: Recurring, changes: {
    name?: string;
    expectedAmount?: number;
    category?: string;
    dueDay?: number;
    endsOn?: string | null;
}): Recurring;
export declare function removeRecurring(recurring: Recurring, options: {
    asOf: string;
}): {
    recurring: Recurring;
    pendingInCurrentMonth: boolean;
};
