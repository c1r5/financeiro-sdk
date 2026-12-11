import { expect, test } from 'bun:test';
import { weekday } from '../calendar';
import {
	occursInMonth,
	applyToSeries,
	countsInProjection,
	setDayAmount,
	unlinkForecastPayment,
	excludeOccurrence,
	markDayPaid,
	occursOnDay,
	revertDay,
	statusOnDay,
	amountOnDay,
	type Forecast
} from './forecast';

test('a previsão ocorre na frequência e o dia pago não volta para o saldo', () => {
	const once: Forecast = {
		id: 'p',
		name: 'Conserto',
		amount: 8000,
		type: 'expense',
		frequency: 'once',
		date: '2026-03-01',
		category: 'other'
	};
	expect(occursOnDay(once, '2026-03-01')).toBe(true);
	expect(occursOnDay(once, '2026-03-02')).toBe(false);
	expect(countsInProjection(once, '2026-03-04', '2026-03-04')).toBe(true);
	expect(countsInProjection(once, '2026-03-01', '2026-03-04')).toBe(false);
	expect(statusOnDay(once, '2026-03-01', '2026-03-04')).toBe('overdue');

	const monthly: Forecast = {
		id: 'm',
		name: 'Curso',
		amount: 20000,
		type: 'expense',
		frequency: 'monthly',
		date: '2026-01-31',
		endsOn: '2026-04-10',
		category: 'education'
	};
	expect(occursOnDay(monthly, '2026-02-28')).toBe(false);
	expect(occursInMonth(monthly, '2026-02')).toBe(false);
	expect(occursOnDay(monthly, '2026-03-31')).toBe(true);
	expect(occursInMonth(monthly, '2026-03')).toBe(true);
	const withoutMarch = excludeOccurrence(monthly, '2026-03-31');
	expect(occursOnDay(withoutMarch, '2026-03-31')).toBe(false);
	expect(occursInMonth(withoutMarch, '2026-03')).toBe(false);
	expect(occursOnDay(monthly, '2026-05-31')).toBe(false);

	const tuesday = '2026-03-03';
	expect(weekday(tuesday)).toBe(2);
	const lunch: Forecast = {
		id: 'd',
		name: 'Almoço',
		amount: 3500,
		type: 'expense',
		frequency: 'daily',
		weekdays: [2],
		date: '2026-03-01',
		category: 'food'
	};
	expect(occursInMonth(lunch, '2026-03')).toBe(false);
	expect(occursOnDay(lunch, tuesday)).toBe(true);
	expect(occursOnDay(lunch, '2026-03-04')).toBe(false);
	const edited = setDayAmount(lunch, tuesday, 2500);
	expect(amountOnDay(edited, tuesday)).toBe(2500);
	expect(amountOnDay(edited, '2026-03-10')).toBe(3500);
	const paid = markDayPaid(edited, tuesday, 'txn-almoco', tuesday, 2500, tuesday);
	expect(statusOnDay(paid, tuesday, '2026-03-03')).toBe('paid');
	expect(countsInProjection(paid, tuesday, '2026-03-01')).toBe(false);
	expect(occursOnDay(paid, tuesday)).toBe(true);
	const reverted = revertDay(paid, tuesday);
	expect(reverted.amountsByDay?.[tuesday]).toBe(2500);
	expect(statusOnDay(reverted, tuesday, '2026-03-03')).toBe('scheduled');
	expect(unlinkForecastPayment([paid], 'txn-almoco')[0].statusByDay?.[tuesday]).toBeUndefined();

	const series = applyToSeries(edited, { ...edited, amount: 4000, name: 'Almoço novo' });
	expect(series.amount).toBe(4000);
	expect(series.amountsByDay).toBeUndefined();
	expect(series.id).toBe('d');
});
