import { expect, test } from 'bun:test';
import { matchesWeekdays } from './weekday';

const sunday = '2026-03-01';
const monday = '2026-03-02';

test('domingo e segunda são dias distintos na lista', () => {
	expect(matchesWeekdays(sunday, [0])).toBe(true);
	expect(matchesWeekdays(sunday, [1])).toBe(false);
	expect(matchesWeekdays(monday, [1])).toBe(true);
	expect(matchesWeekdays(monday, [0])).toBe(false);
});

test('lista vazia não casa nenhum dia', () => {
	expect(matchesWeekdays(sunday, [])).toBe(false);
	expect(matchesWeekdays(monday, [])).toBe(false);
});

test('lista ausente não casa nenhum dia e dias úteis pulam o domingo', () => {
	expect(matchesWeekdays(sunday, undefined)).toBe(false);
	expect(matchesWeekdays(monday, undefined)).toBe(false);
	expect(matchesWeekdays(sunday, [1, 2, 3, 4, 5])).toBe(false);
	expect(matchesWeekdays(monday, [1, 2, 3, 4, 5])).toBe(true);
});
