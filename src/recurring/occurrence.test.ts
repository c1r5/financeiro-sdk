import { expect, test } from 'bun:test';
import { appliesInMonth, createRecurring, occurrenceDate } from './recurring';
import { dayExistsInMonth } from './occurrence';

const base = {
	createdAt: '2026-01-01T12:00:00.000Z',
	name: 'Assinatura',
	category: 'subscriptions' as const,
	type: 'expense' as const,
	expectedAmount: 5000,
	accountId: 'acc_a'
};

test('o dia existe no mês civil e o dia fora do mês não existe', () => {
	expect(dayExistsInMonth(2026, 4, 15)).toBe(true);
	expect(dayExistsInMonth(2026, 4, 30)).toBe(true);
	expect(dayExistsInMonth(2026, 2, 31)).toBe(false);
	expect(dayExistsInMonth(2024, 2, 29)).toBe(true);
	expect(dayExistsInMonth(2025, 2, 29)).toBe(false);
	expect(dayExistsInMonth(2026, 4, 0)).toBe(false);
});

test('a ocorrência só existe dentro da vigência e do dia do mês', () => {
	const startsLate = createRecurring({
		...base,
		id: 'rec_1',
		dueDay: 15,
		startsOn: '2026-04-20'
	});
	expect(occurrenceDate(startsLate, '2026-04')).toBeNull();
	expect(appliesInMonth(startsLate, '2026-04')).toBe(false);
	expect(occurrenceDate(startsLate, '2026-05')).toBe('2026-05-15');

	const endsEarly = createRecurring({
		...base,
		id: 'rec_2',
		dueDay: 15,
		startsOn: '2026-01-01',
		endsOn: '2026-04-10'
	});
	expect(occurrenceDate(endsEarly, '2026-04')).toBeNull();
	expect(appliesInMonth(endsEarly, '2026-04')).toBe(false);
	expect(occurrenceDate(endsEarly, '2026-03')).toBe('2026-03-15');

	const dayThirtyOne = createRecurring({
		...base,
		id: 'rec_3',
		dueDay: 31,
		startsOn: '2026-01-01'
	});
	expect(occurrenceDate(dayThirtyOne, '2026-02')).toBeNull();
	expect(appliesInMonth(dayThirtyOne, '2026-02')).toBe(false);

	const happy = createRecurring({
		...base,
		id: 'rec_4',
		dueDay: 15,
		startsOn: '2026-01-01'
	});
	expect(occurrenceDate(happy, '2026-04')).toBe('2026-04-15');
	expect(appliesInMonth(happy, '2026-04')).toBe(true);
});
