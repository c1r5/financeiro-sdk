import { CivilDate } from '../ledger/domain/civil-date';
import { DomainError } from '../ledger/domain/error';
import { Money } from '../ledger/domain/money';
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

export function editRecurring(recurring: Recurring, changes: RecurringChanges): Recurring {
	const next: Recurring = { ...recurring };
	if (changes.name !== undefined) next.name = changes.name;
	if (changes.expectedAmount !== undefined) next.expectedAmount = Money.from(changes.expectedAmount).value;
	if (changes.category !== undefined) next.category = changes.category;
	if (changes.dueDay !== undefined) next.dueDay = changes.dueDay;
	if (changes.accountId !== undefined) next.accountId = changes.accountId;
	if (changes.cardId === null) delete next.cardId;
	else if (changes.cardId !== undefined) next.cardId = changes.cardId;
	if (changes.startsOn !== undefined) next.startsOn = CivilDate.from(changes.startsOn).value;
	if (changes.endsOn === null) delete next.endsOn;
	else if (changes.endsOn !== undefined) next.endsOn = CivilDate.from(changes.endsOn).value;
	if (changes.active !== undefined) {
		next.active = changes.active;
		if (changes.active) delete next.removedAt;
	}
	return next;
}

/**
 * só apaga recorrência sem pagamento lançado; histórico pago bloqueia e o caminho é desativar
 */
export function removeRecurring(recurring: Recurring): { removed: string } {
	if (hasPayments(recurring)) throw new DomainError('recurring_has_payments');
	return { removed: recurring.id };
}

function hasPayments(recurring: Recurring): boolean {
	if (Object.keys(recurring.paymentsByMonth ?? {}).length > 0) return true;
	if (Object.keys(recurring.paidOnByMonth ?? {}).length > 0) return true;
	if (Object.keys(recurring.paidAmountByMonth ?? {}).length > 0) return true;
	return Object.values(recurring.statusByMonth).some((status) => status === 'paid');
}
