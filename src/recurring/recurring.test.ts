import { expect, test } from 'bun:test';
import { recordEntry } from '../ledger/domain/record-entry';
import {
	appliesInMonth,
	createRecurring,
	occurrenceDate,
	unlinkPayment,
	pendingInMonth,
	markPaid,
	statusInMonth,
	linkUniquePayments
} from './recurring';

test('a recorrente vale só no intervalo e o pagamento único vira ponteiro', () => {
	const rent = createRecurring({
		id: 'aluguel',
		createdAt: '2026-03-22T12:00:00.000Z',
		name: 'Aluguel',
		category: 'housing',
		type: 'expense',
		expectedAmount: -150000,
		dueDay: 15,
		startsOn: '2026-03-22',
		endsOn: '2026-05-10',
		accountId: 'cc'
	});
	expect(rent.expectedAmount).toBe(150000);
	expect(rent.createdAt).toBe('2026-03-22T12:00:00.000Z');
	expect(occurrenceDate({ ...rent, dueDay: 31 }, '2026-02')).toBeNull();
	expect(appliesInMonth(rent, '2026-03')).toBe(false);
	expect(appliesInMonth(rent, '2026-04')).toBe(true);
	expect(occurrenceDate(rent, '2026-04')).toBe('2026-04-15');
	expect(appliesInMonth(rent, '2026-05')).toBe(false);

	const paidOne = markPaid(rent, '2026-04', 'txn-1', '2026-04-15', 150000, '2026-04-15');
	expect(statusInMonth(paidOne, '2026-04')).toBe('paid');
	expect(paidOne.paymentsByMonth?.['2026-04']).toBe('txn-1');
	expect(pendingInMonth([paidOne, { ...rent, id: 'off', active: false }], '2026-04')).toEqual(
		[]
	);

	const reverted = unlinkPayment([paidOne], 'txn-1')[0];
	expect(statusInMonth(reverted, '2026-04')).toBe('scheduled');
	expect(reverted.paymentsByMonth?.['2026-04']).toBeUndefined();
	expect(pendingInMonth([reverted], '2026-04').map((r) => r.id)).toEqual(['aluguel']);

	const withoutPointer = {
		...rent,
		statusByMonth: { '2026-04': 'paid' as const },
		paymentsByMonth: {}
	};
	const line = recordEntry({
		id: 'txn-unica',
		createdAt: rent.createdAt,
		date: '2026-04-15',
		description: 'Aluguel',
		type: 'expense',
		amount: 150000,
		category: 'housing',
		accountId: 'cc'
	});
	const duplicate = { ...line, id: 'txn-outra' };
	expect(linkUniquePayments([withoutPointer], [line, duplicate])[0].paymentsByMonth).toEqual(
		{}
	);
	expect(linkUniquePayments([withoutPointer], [line])[0].paymentsByMonth?.['2026-04']).toBe(
		'txn-unica'
	);
});
