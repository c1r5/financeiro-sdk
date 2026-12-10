import { expect, test } from 'bun:test';
import { recordEntry } from '../ledger/domain/record-entry';
import { DomainError } from '../ledger/domain/error';
import {
	appliesInMonth,
	createRecurring,
	occurrenceDate,
	unlinkPayment,
	pendingInMonth,
	markPaid,
	markScheduled,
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

	const paidOne = markPaid(rent, '2026-04', {
		transactionId: 'txn-1',
		paidOn: '2026-04-15',
		amount: 150000,
		today: '2026-04-20'
	});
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

const rent = createRecurring({
	id: 'aluguel-dez',
	createdAt: '2026-03-22T12:00:00.000Z',
	name: 'Aluguel',
	category: 'housing',
	type: 'expense',
	expectedAmount: 150000,
	dueDay: 10,
	startsOn: '2025-01-01',
	endsOn: '2025-12-31',
	accountId: 'cc'
});

/** Código do `DomainError` lançado; falha quando nada é lançado. */
function codeOf(run: () => unknown): string {
	try {
		run();
	} catch (error) {
		return (error as DomainError).code;
	}
	throw new Error('esperava um DomainError');
}

test('pagamento em janeiro mantém dezembro pago e guarda a data real', () => {
	const paid = markPaid(rent, '2025-12', {
		transactionId: 'txn-jan',
		paidOn: '2026-01-08',
		amount: 152000,
		today: '2026-01-08'
	});
	expect(statusInMonth(paid, '2025-12')).toBe('paid');
	expect(paid.paymentsByMonth?.['2025-12']).toBe('txn-jan');
	expect(paid.paidOnByMonth?.['2025-12']).toBe('2026-01-08');
	expect(paid.paidAmountByMonth?.['2025-12']).toBe(152000);
	expect(occurrenceDate(paid, '2025-12')).toBe('2025-12-10');
});

test('recusa paidOn futuro em relação a today', () => {
	expect(
		codeOf(() =>
			markPaid(rent, '2025-12', {
				transactionId: 'txn-jan',
				paidOn: '2026-01-09',
				amount: 150000,
				today: '2026-01-08'
			})
		)
	).toBe('invalid_civil_date');
});

test('aceita pagamento atrasado depois de endsOn', () => {
	const late = markPaid(rent, '2025-12', {
		transactionId: 'txn-atrasado',
		paidOn: '2026-02-20',
		amount: 150000,
		today: '2026-02-20'
	});
	expect(statusInMonth(late, '2025-12')).toBe('paid');
	expect(late.paidOnByMonth?.['2025-12']).toBe('2026-02-20');
});

test('recusa paidOn antes de startsOn', () => {
	expect(
		codeOf(() =>
			markPaid(rent, '2025-12', {
				transactionId: 'txn-cedo',
				paidOn: '2024-12-31',
				amount: 150000,
				today: '2026-01-08'
			})
		)
	).toBe('invalid_civil_date');
});

test('recusa paidOn que não é data civil real', () => {
	expect(
		codeOf(() =>
			markPaid(rent, '2025-12', {
				transactionId: 'txn-invalido',
				paidOn: '2026-02-30',
				amount: 150000,
				today: '2026-01-08'
			})
		)
	).toBe('invalid_civil_date');
});

test('desmarcar limpa transactionId, paidOn e paidAmount do mês', () => {
	const paid = markPaid(rent, '2025-12', {
		transactionId: 'txn-jan',
		paidOn: '2026-01-08',
		amount: 152000,
		today: '2026-01-08'
	});
	const scheduled = markScheduled(paid, '2025-12');
	expect(statusInMonth(scheduled, '2025-12')).toBe('scheduled');
	expect(scheduled.paymentsByMonth?.['2025-12']).toBeUndefined();
	expect(scheduled.paidOnByMonth?.['2025-12']).toBeUndefined();
	expect(scheduled.paidAmountByMonth?.['2025-12']).toBeUndefined();
});

test('desmarcar mês nunca pago não lança e devolve igual', () => {
	const scheduled = markScheduled(rent, '2025-11');
	expect(scheduled).toEqual(rent);
	expect(scheduled.paidOnByMonth).toBeUndefined();
	expect(scheduled.paidAmountByMonth).toBeUndefined();
});

test('o valor pago não vira expectativa: expectedAmount continua intocado', () => {
	const paid = markPaid(rent, '2025-12', {
		transactionId: 'txn-jan',
		paidOn: '2026-01-08',
		amount: 152000,
		today: '2026-01-08'
	});
	expect(paid.expectedAmount).toBe(rent.expectedAmount);
	const reverted = markScheduled(paid, '2025-12');
	expect(reverted.expectedAmount).toBe(150000);
	expect(reverted.paidAmountByMonth).toBeUndefined();
});

test('desmarcar um mês preserva o pagamento real dos outros meses', () => {
	const december = markPaid(rent, '2025-12', {
		transactionId: 'txn-dez',
		paidOn: '2025-12-10',
		amount: 150000,
		today: '2025-12-10'
	});
	const both = markPaid(december, '2025-11', {
		transactionId: 'txn-nov',
		paidOn: '2025-11-10',
		amount: 149000,
		today: '2025-11-10'
	});
	const onlyNovember = markScheduled(both, '2025-12');
	expect(onlyNovember.paidOnByMonth).toEqual({ '2025-11': '2025-11-10' });
	expect(onlyNovember.paidAmountByMonth).toEqual({ '2025-11': 149000 });
	expect(statusInMonth(onlyNovember, '2025-12')).toBe('scheduled');
	expect(both.paidOnByMonth?.['2025-12']).toBe('2025-12-10');
});

test('desvincular o lançamento limpa também paidOn e paidAmount', () => {
	const paid = markPaid(rent, '2025-12', {
		transactionId: 'txn-jan',
		paidOn: '2026-01-08',
		amount: 152000,
		today: '2026-01-08'
	});
	const unlinked = unlinkPayment([paid], 'txn-jan')[0];
	expect(statusInMonth(unlinked, '2025-12')).toBe('scheduled');
	expect(unlinked.paidOnByMonth).toBeUndefined();
	expect(unlinked.paidAmountByMonth).toBeUndefined();
	expect(unlinked.expectedAmount).toBe(150000);
});
