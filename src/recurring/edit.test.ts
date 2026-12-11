import { expect, test } from 'bun:test';
import { editRecurring, removeRecurring } from './edit';
import { occurrenceDate } from './occurrence';
import { createRecurring, markPaid } from './recurring';

test('reajuste preserva pagamento, remoção avisa pendência e dia 31 some em abril', () => {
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
	const raised = editRecurring(february, { expectedAmount: 180000, name: 'Aluguel novo' });
	expect(raised.expectedAmount).toBe(180000);
	expect(raised.name).toBe('Aluguel novo');
	expect(raised.paidAmountByMonth?.['2026-01']).toBe(150000);
	expect(raised.paidAmountByMonth?.['2026-02']).toBe(150000);
	expect(raised.paidOnByMonth?.['2026-01']).toBe('2026-01-10');

	const open = removeRecurring(rent, { asOf: '2026-04-10' });
	expect(open.pendingInCurrentMonth).toBe(true);
	expect(open.recurring.active).toBe(false);
	expect(open.recurring.removedAt).toBe('2026-04-10');
	expect(rent.active).toBe(true);

	const paidApril = markPaid(rent, '2026-04', 'txn-abr', '2026-04-10', 150000, '2026-04-10');
	expect(removeRecurring(paidApril, { asOf: '2026-04-10' }).pendingInCurrentMonth).toBe(false);

	const thirtyFirst = editRecurring(rent, { dueDay: 31 });
	expect(occurrenceDate(thirtyFirst, '2026-04')).toBeNull();
	expect(occurrenceDate(thirtyFirst, '2026-05')).toBe('2026-05-31');
});
