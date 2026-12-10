import { expect, test } from 'bun:test';
import { weekday } from '../calendar';
import { DomainError } from '../ledger/domain/error';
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
	const paid = markDayPaid(edited, tuesday, {
		transactionId: 'txn-almoco',
		paidOn: tuesday,
		amount: 2500,
		today: '2026-03-03'
	});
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

const monthlyRent: Forecast = {
	id: 'aluguel-previsto',
	name: 'Aluguel',
	amount: 150000,
	type: 'expense',
	frequency: 'monthly',
	date: '2026-01-10',
	endsOn: '2026-12-10',
	category: 'housing'
};

/** Código do `DomainError` lançado; falha quando nada é lançado. */
function codeOf(run: () => unknown): string {
	try {
		run();
	} catch (error) {
		return (error as DomainError).code;
	}
	throw new Error('esperava um DomainError');
}

test('dia de dezembro pago em janeiro continua pago e guarda a data real', () => {
	const paid = markDayPaid(monthlyRent, '2026-12-10', {
		transactionId: 'txn-jan',
		paidOn: '2027-01-08',
		amount: 152000,
		today: '2027-01-08'
	});
	expect(paid.statusByDay?.['2026-12-10']).toBe('paid');
	expect(paid.paymentsByDay?.['2026-12-10']).toBe('txn-jan');
	expect(paid.paidOnByDay?.['2026-12-10']).toBe('2027-01-08');
	expect(paid.paidAmountByDay?.['2026-12-10']).toBe(152000);
	expect(occursOnDay(paid, '2026-12-10')).toBe(true);
});

test('recusa paidOn futuro em relação a today', () => {
	expect(
		codeOf(() =>
			markDayPaid(monthlyRent, '2026-12-10', {
				transactionId: 'txn-jan',
				paidOn: '2027-01-09',
				amount: 150000,
				today: '2027-01-08'
			})
		)
	).toBe('invalid_civil_date');
});

test('aceita pagamento atrasado depois de endsOn', () => {
	const late = markDayPaid(monthlyRent, '2026-12-10', {
		transactionId: 'txn-atrasado',
		paidOn: '2027-01-20',
		amount: 150000,
		today: '2027-01-20'
	});
	expect(late.statusByDay?.['2026-12-10']).toBe('paid');
	expect(late.paidOnByDay?.['2026-12-10']).toBe('2027-01-20');
});

test('recusa paidOn anterior ao dia da ocorrência', () => {
	expect(
		codeOf(() =>
			markDayPaid(monthlyRent, '2026-12-10', {
				transactionId: 'txn-cedo',
				paidOn: '2026-12-09',
				amount: 150000,
				today: '2026-12-20'
			})
		)
	).toBe('invalid_civil_date');
});

test('recusa paidOn que não é data civil real', () => {
	expect(
		codeOf(() =>
			markDayPaid(monthlyRent, '2026-12-10', {
				transactionId: 'txn-invalido',
				paidOn: '2026-02-30',
				amount: 150000,
				today: '2026-12-20'
			})
		)
	).toBe('invalid_civil_date');
});

test('desmarcar o dia limpa transactionId, paidOn e paidAmount', () => {
	const paid = markDayPaid(monthlyRent, '2026-12-10', {
		transactionId: 'txn-jan',
		paidOn: '2027-01-08',
		amount: 152000,
		today: '2027-01-08'
	});
	const reverted = revertDay(paid, '2026-12-10');
	expect(reverted.statusByDay?.['2026-12-10']).toBeUndefined();
	expect(reverted.paymentsByDay?.['2026-12-10']).toBeUndefined();
	expect(reverted.paidOnByDay?.['2026-12-10']).toBeUndefined();
	expect(reverted.paidAmountByDay?.['2026-12-10']).toBeUndefined();
});

test('desmarcar dia nunca pago não lança e devolve igual', () => {
	const reverted = revertDay(monthlyRent, '2026-11-10');
	expect(reverted).toEqual(monthlyRent);
	expect(reverted.paidOnByDay).toBeUndefined();
	expect(reverted.paidAmountByDay).toBeUndefined();
});

test('o valor pago não vira expectativa: amount continua intocado', () => {
	const paid = markDayPaid(monthlyRent, '2026-12-10', {
		transactionId: 'txn-jan',
		paidOn: '2027-01-08',
		amount: 152000,
		today: '2027-01-08'
	});
	expect(amountOnDay(paid, '2026-12-10')).toBe(150000);
	expect(amountOnDay(revertDay(paid, '2026-12-10'), '2026-12-10')).toBe(150000);
});

test('desmarcar o dia preserva o pagamento real dos outros dias', () => {
	const november = markDayPaid(monthlyRent, '2026-11-10', {
		transactionId: 'txn-nov',
		paidOn: '2026-11-10',
		amount: 149000,
		today: '2026-11-10'
	});
	const both = markDayPaid(november, '2026-12-10', {
		transactionId: 'txn-dez',
		paidOn: '2026-12-10',
		amount: 150000,
		today: '2026-12-10'
	});
	const onlyNovember = revertDay(both, '2026-12-10');
	expect(onlyNovember.paidOnByDay).toEqual({ '2026-11-10': '2026-11-10' });
	expect(onlyNovember.paidAmountByDay).toEqual({ '2026-11-10': 149000 });
	expect(both.paidOnByDay?.['2026-12-10']).toBe('2026-12-10');
});

test('desvincular o lançamento limpa também paidOn e paidAmount do dia', () => {
	const paid = markDayPaid(monthlyRent, '2026-12-10', {
		transactionId: 'txn-jan',
		paidOn: '2027-01-08',
		amount: 152000,
		today: '2027-01-08'
	});
	const unlinked = unlinkForecastPayment([paid], 'txn-jan')[0];
	expect(unlinked.statusByDay?.['2026-12-10']).toBeUndefined();
	expect(unlinked.paymentsByDay?.['2026-12-10']).toBeUndefined();
	expect(unlinked.paidOnByDay).toBeUndefined();
	expect(unlinked.paidAmountByDay).toBeUndefined();
	expect(amountOnDay(unlinked, '2026-12-10')).toBe(150000);
});
