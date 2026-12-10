import { expect, test } from 'bun:test';
import { appliesInMonth, statusInMonth } from '../recurring/recurring';
import { rentDueInMarch, rentPaidTwice, subscriptionOnDay31 } from './recurring-edit';

test('a fixture do reajuste tem dois pagamentos com o valor da época', () => {
	expect(statusInMonth(rentPaidTwice, '2025-11')).toBe('paid');
	expect(statusInMonth(rentPaidTwice, '2025-12')).toBe('paid');
	expect(rentPaidTwice.paidAmountByMonth).toEqual({ '2025-11': 149000, '2025-12': 150000 });
	expect(rentPaidTwice.expectedAmount).toBe(150000);
});

test('a fixture da pendência tem ocorrência em aberto no mês de março', () => {
	expect(appliesInMonth(rentDueInMarch, '2026-03')).toBe(true);
	expect(statusInMonth(rentDueInMarch, '2026-03')).toBe('scheduled');
});

test('a fixture do dia 31 não gera ocorrência em abril', () => {
	expect(appliesInMonth(subscriptionOnDay31, '2026-04')).toBe(false);
	expect(appliesInMonth(subscriptionOnDay31, '2026-05')).toBe(true);
});
