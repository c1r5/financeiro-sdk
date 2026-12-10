import { expect, test } from 'bun:test';
import { occursInMonth, occursOnDay, excludeOccurrence, type Forecast } from '../forecast/forecast';
import { appliesInMonth, occurrenceDate } from '../recurring/recurring';
import {
	BUSINESS_DAYS_WITH_EXCLUSION,
	MONTHLY_FROM_DAY_31,
	SHARED_WINDOW_INSIDE,
	SHARED_WINDOW_OUTSIDE,
	sharedWindowForecast,
	sharedWindowRecurring
} from './occurrence';

test('a previsão mensal que começa no dia 31 pulsa só nos meses com o dia 31', () => {
	expect(occursOnDay(MONTHLY_FROM_DAY_31, '2026-01-31')).toBe(true);
	expect(occursOnDay(MONTHLY_FROM_DAY_31, '2026-02-28')).toBe(false);
	expect(occursInMonth(MONTHLY_FROM_DAY_31, '2026-02')).toBe(false);
	expect(occursInMonth(MONTHLY_FROM_DAY_31, '2026-03')).toBe(true);
	expect(occursOnDay(MONTHLY_FROM_DAY_31, '2026-03-31')).toBe(true);
});

test('a previsão diária de dias úteis respeita a data excluída', () => {
	const friday = '2026-03-06';
	const saturday = '2026-03-07';
	const excluded = '2026-03-04';
	expect(occursOnDay(BUSINESS_DAYS_WITH_EXCLUSION, friday)).toBe(true);
	expect(occursOnDay(BUSINESS_DAYS_WITH_EXCLUSION, saturday)).toBe(false);
	expect(occursOnDay(BUSINESS_DAYS_WITH_EXCLUSION, excluded)).toBe(false);
	const restored: Forecast = { ...BUSINESS_DAYS_WITH_EXCLUSION, excludedDates: [] };
	expect(occursOnDay(restored, excluded)).toBe(true);
	expect(excludeOccurrence(restored, friday).excludedDates).toEqual([friday]);
});

test('recorrência e previsão com a mesma vigência recusam no mesmo dia', () => {
	expect(occurrenceDate(sharedWindowRecurring, '2026-04')).toBe(SHARED_WINDOW_INSIDE);
	expect(occursOnDay(sharedWindowForecast, SHARED_WINDOW_INSIDE)).toBe(true);

	expect(occurrenceDate(sharedWindowRecurring, '2026-05')).toBeNull();
	expect(appliesInMonth(sharedWindowRecurring, '2026-05')).toBe(false);
	expect(occursOnDay(sharedWindowForecast, SHARED_WINDOW_OUTSIDE)).toBe(false);
	expect(occursInMonth(sharedWindowForecast, '2026-05')).toBe(false);
});
