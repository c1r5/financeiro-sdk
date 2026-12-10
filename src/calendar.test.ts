import { describe, expect, test } from 'bun:test';
import {
	advanceMonth,
	daysInMonth,
	lastDayOfMonth,
	monthsBetween,
	parts,
	previousMonth,
	utcDate
} from './calendar';

describe('virada de dezembro para janeiro', () => {
	test('advanceMonth e previousMonth atravessam o ano', () => {
		expect(advanceMonth('2026-12', 1)).toBe('2027-01');
		expect(advanceMonth('2026-01', -1)).toBe('2025-12');
		expect(previousMonth('2027-01')).toBe('2026-12');
		expect(previousMonth('2026-12')).toBe('2026-11');
	});

	test('monthsBetween cruza o ano sem buraco', () => {
		expect(monthsBetween('2026-11', '2027-02')).toEqual([
			'2026-11',
			'2026-12',
			'2027-01',
			'2027-02'
		]);
	});

	test('lastDayOfMonth devolve o último dia de dezembro e de janeiro', () => {
		expect(lastDayOfMonth('2026-12')).toBe('2026-12-31');
		expect(lastDayOfMonth('2027-01')).toBe('2027-01-31');
	});
});

describe('fevereiro bissexto e não bissexto', () => {
	test('2024 é bissexto e 2025 não é', () => {
		expect(daysInMonth(2024, 2)).toBe(29);
		expect(lastDayOfMonth('2024-02')).toBe('2024-02-29');
		expect(daysInMonth(2025, 2)).toBe(28);
		expect(lastDayOfMonth('2025-02')).toBe('2025-02-28');
	});

	test('2100 não é bissexto, embora seja divisível por 4', () => {
		expect(daysInMonth(2100, 2)).toBe(28);
		expect(lastDayOfMonth('2100-02')).toBe('2100-02-28');
	});
});

describe('monthsBetween', () => {
	test('inclusivo nas pontas', () => {
		expect(monthsBetween('2026-03', '2026-05')).toEqual(['2026-03', '2026-04', '2026-05']);
	});

	test('start igual a end devolve um elemento', () => {
		expect(monthsBetween('2026-03', '2026-03')).toEqual(['2026-03']);
	});

	test('start depois de end devolve lista vazia', () => {
		expect(monthsBetween('2026-05', '2026-03')).toEqual([]);
	});

	test('intervalo acima de 1200 meses é cortado em 1200', () => {
		const months = monthsBetween('2000-01', '2100-01');
		expect(months.length).toBe(1200);
		expect(months[0]).toBe('2000-01');
		expect(months[1199]).toBe('2099-12');
	});
});

describe('utcDate e parts', () => {
	test('normalizam o dia fora do mês', () => {
		expect(utcDate(2026, 1, 32)).toBe('2026-02-01');
		expect(utcDate(2026, 13, 1)).toBe('2027-01-01');
		expect(parts('2026-02-28')).toEqual({ year: 2026, month: 2, day: 28 });
	});
});
