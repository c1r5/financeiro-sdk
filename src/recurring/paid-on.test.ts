import { expect, test } from 'bun:test';
import { DomainError } from '../ledger/domain/error';
import { markDayPaid, revertDay, type Forecast } from '../forecast/forecast';
import { createRecurring, markPaid, markScheduled, statusInMonth } from './recurring';

function capture(run: () => unknown): DomainError {
	try {
		run();
	} catch (error) {
		if (error instanceof DomainError) return error;
		throw error;
	}
	throw new Error('esperava DomainError');
}

test('a data real do pagamento fica na ocorrência e some ao desmarcar', () => {
	const rent = createRecurring({
		id: 'aluguel',
		createdAt: '2026-03-01T12:00:00.000Z',
		name: 'Aluguel',
		category: 'housing',
		type: 'expense',
		expectedAmount: 150000,
		dueDay: 10,
		startsOn: '2026-01-01',
		endsOn: '2026-12-31',
		accountId: 'cc'
	});
	const paidLate = markPaid(rent, '2026-12', 'txn-jan', '2027-01-08', 150000, '2027-01-08');
	expect(statusInMonth(paidLate, '2026-12')).toBe('paid');
	expect(paidLate.paidOnByMonth?.['2026-12']).toBe('2027-01-08');
	expect(paidLate.paidAmountByMonth?.['2026-12']).toBe(150000);

	expect(capture(() => markPaid(rent, '2026-12', 'txn-futuro', '2027-01-09', 150000, '2027-01-08')).code).toBe(
		'invalid_civil_date'
	);

	const ended = createRecurring({
		id: 'curso',
		createdAt: '2026-01-01T12:00:00.000Z',
		name: 'Curso',
		category: 'education',
		type: 'expense',
		expectedAmount: 20000,
		dueDay: 5,
		startsOn: '2026-01-01',
		endsOn: '2026-03-31',
		accountId: 'cc'
	});
	const afterEnd = markPaid(ended, '2026-03', 'txn-atraso', '2026-04-10', 20000, '2026-04-10');
	expect(afterEnd.paidOnByMonth?.['2026-03']).toBe('2026-04-10');

	const cleared = markScheduled(paidLate, '2026-12');
	expect(cleared.paidOnByMonth?.['2026-12']).toBeUndefined();
	expect(cleared.paidAmountByMonth?.['2026-12']).toBeUndefined();
	expect(cleared.paymentsByMonth?.['2026-12']).toBeUndefined();
	expect(statusInMonth(cleared, '2026-12')).toBe('scheduled');

	const gym: Forecast = {
		id: 'gym',
		name: 'Academia',
		amount: 12000,
		type: 'expense',
		frequency: 'monthly',
		date: '2026-12-18',
		category: 'subscriptions'
	};
	const gymPaid = markDayPaid(gym, '2026-12-18', 'txn-gym', '2026-12-20', 12000, '2026-12-20');
	expect(gymPaid.paidOnByDay?.['2026-12-18']).toBe('2026-12-20');
	expect(gymPaid.paidAmountByDay?.['2026-12-18']).toBe(12000);
	const gymCleared = revertDay(gymPaid, '2026-12-18');
	expect(gymCleared.paidOnByDay?.['2026-12-18']).toBeUndefined();
	expect(gymCleared.paidAmountByDay?.['2026-12-18']).toBeUndefined();
});
