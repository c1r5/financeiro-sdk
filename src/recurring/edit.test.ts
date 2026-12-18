import { expect, test } from 'bun:test';
import { DomainError } from '../ledger/domain/error';
import { editRecurring, removeRecurring } from './edit';
import { occurrenceDate } from './occurrence';
import { createRecurring, markPaid, statusInMonth } from './recurring';

function capture(run: () => unknown): DomainError {
	try {
		run();
	} catch (error) {
		if (error instanceof DomainError) return error;
		throw error;
	}
	throw new Error('esperava DomainError');
}

test('reajuste preserva pagamento, remoção bloqueia paga e dia 31 some em abril', () => {
	const rent = createRecurring({
		id: 'aluguel',
		createdAt: '2026-01-01T12:00:00.000Z',
		name: 'Aluguel',
		category: 'housing',
		type: 'expense',
		expectedAmount: 150000,
		dueDay: 10,
		startsOn: '2026-01-01',
		accountId: 'cc'
	});
	const january = markPaid(rent, '2026-01', 'txn-jan', '2026-01-10', 150000, '2026-01-10');
	const february = markPaid(january, '2026-02', 'txn-fev', '2026-02-10', 150000, '2026-02-10');
	const raised = editRecurring(february, {
		expectedAmount: 180000,
		name: 'Aluguel novo',
		cardId: 'card-b',
		accountId: 'acc-b',
		startsOn: '2026-02-01',
		endsOn: '2026-12-31',
		active: true
	});
	expect(raised.expectedAmount).toBe(180000);
	expect(raised.name).toBe('Aluguel novo');
	expect(raised.cardId).toBe('card-b');
	expect(raised.accountId).toBe('acc-b');
	expect(raised.startsOn).toBe('2026-02-01');
	expect(raised.endsOn).toBe('2026-12-31');
	expect(raised.paidAmountByMonth?.['2026-01']).toBe(150000);
	expect(raised.paidAmountByMonth?.['2026-02']).toBe(150000);
	expect(raised.paidOnByMonth?.['2026-01']).toBe('2026-01-10');
	expect(statusInMonth(raised, '2026-02')).toBe('paid');
	expect(raised.paymentsByMonth?.['2026-02']).toBe('txn-fev');

	const cleared = editRecurring(raised, { cardId: null, endsOn: null, active: false });
	expect(cleared.cardId).toBeUndefined();
	expect(cleared.endsOn).toBeUndefined();
	expect(cleared.active).toBe(false);
	expect(cleared.paymentsByMonth?.['2026-01']).toBe('txn-jan');

	const withoutPayments = removeRecurring(rent);
	expect(withoutPayments).toEqual({ removed: 'aluguel' });
	expect(rent.active).toBe(true);
	expect(rent.cardId).toBeUndefined();

	const paidError = capture(() => removeRecurring(february));
	expect(paidError.code).toBe('recurring_has_payments');
	const manuallyPaid = { ...rent, statusByMonth: { '2026-03': 'paid' as const } };
	expect(capture(() => removeRecurring(manuallyPaid)).code).toBe('recurring_has_payments');

	const thirtyFirst = editRecurring(rent, { dueDay: 31 });
	expect(occurrenceDate(thirtyFirst, '2026-04')).toBeNull();
	expect(occurrenceDate(thirtyFirst, '2026-05')).toBe('2026-05-31');

	expect(capture(() => editRecurring(rent, { startsOn: '2026-02-30' })).code).toBe(
		'invalid_civil_date'
	);
	expect(capture(() => editRecurring(rent, { endsOn: '2026-13-01' })).code).toBe(
		'invalid_civil_date'
	);
});
