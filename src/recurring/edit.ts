import { Money } from '../ledger/domain/money';
import { appliesInMonth } from './occurrence';
import { statusInMonth, type Recurring } from './recurring';

export function editRecurring(
	recurring: Recurring,
	changes: {
		name?: string;
		expectedAmount?: number;
		category?: string;
		dueDay?: number;
		endsOn?: string | null;
	}
): Recurring {
	const next: Recurring = { ...recurring };
	if (changes.name !== undefined) next.name = changes.name;
	if (changes.expectedAmount !== undefined) next.expectedAmount = Money.from(changes.expectedAmount).value;
	if (changes.category !== undefined) next.category = changes.category;
	if (changes.dueDay !== undefined) next.dueDay = changes.dueDay;
	if (changes.endsOn !== undefined) {
		if (changes.endsOn === null) delete next.endsOn;
		else next.endsOn = changes.endsOn;
	}
	return next;
}

export function removeRecurring(
	recurring: Recurring,
	options: { asOf: string }
): { recurring: Recurring; pendingInCurrentMonth: boolean } {
	const month = options.asOf.slice(0, 7);
	const pendingInCurrentMonth =
		recurring.active &&
		appliesInMonth(recurring, month) &&
		statusInMonth(recurring, month) === 'scheduled';
	return {
		recurring: { ...recurring, active: false, removedAt: options.asOf },
		pendingInCurrentMonth
	};
}
