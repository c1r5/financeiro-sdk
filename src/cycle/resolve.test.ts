import { describe, expect, test } from 'bun:test';
import type { Forecast } from '../forecast/forecast';
import { lastDayOfMonth } from '../calendar';
import { recordEntry } from '../ledger/domain/record-entry';
import { createRecurring, markPaid } from '../recurring/recurring';
import {
	baseIncome,
	cardWindow,
	nextSalaryDate,
	openingIncome,
	resolveCycle,
	salaryCalendar,
	salaryDatesInMonth,
	type Cycle,
	type CycleInput
} from './resolve';

const CREATED_AT = '2026-12-01T12:00:00.000Z';

function salaryTransaction(id: string, date: string, amount: number) {
	return recordEntry({
		id,
		createdAt: `${date}T12:00:00.000Z`,
		date,
		description: 'Salário',
		type: 'income',
		amount,
		category: 'salary',
		accountId: 'cc'
	});
}

function salaryRecurring(input: {
	id: string;
	dueDay: number;
	amount?: number;
	startsOn?: string;
	endsOn?: string;
	active?: boolean;
}) {
	const recurring = createRecurring({
		id: input.id,
		createdAt: CREATED_AT,
		name: 'Salário',
		category: 'salary',
		type: 'income',
		expectedAmount: input.amount ?? 1000000,
		dueDay: input.dueDay,
		startsOn: input.startsOn ?? '2020-01-01',
		accountId: 'cc'
	});
	if (input.endsOn !== undefined) recurring.endsOn = input.endsOn;
	if (input.active === false) recurring.active = false;
	return recurring;
}

function salaryForecast(input: {
	id: string;
	date: string;
	amount?: number;
	endsOn?: string;
}): Forecast {
	const forecast: Forecast = {
		id: input.id,
		name: 'Salário previsto',
		amount: input.amount ?? 800000,
		type: 'income',
		frequency: 'monthly',
		date: input.date,
		category: 'salary'
	};
	if (input.endsOn !== undefined) forecast.endsOn = input.endsOn;
	return forecast;
}

function input(overrides: Partial<CycleInput>): CycleInput {
	return {
		month: '2026-12',
		asOf: '2026-12-15',
		recurrings: [],
		forecasts: [],
		transactions: [],
		...overrides
	};
}

function cycleOf(input: CycleInput): { cycle: Cycle; calendar: string[] } {
	const calendar = salaryCalendar(input);
	const cycle = resolveCycle({ ...input, income: openingIncome(input), salaryDates: calendar });
	return { cycle, calendar };
}

describe('o ciclo abre no salário e fecha na véspera do próximo', () => {
	test('salário no dia 5 fecha no dia 4 do mês seguinte', () => {
		const { cycle } = cycleOf(input({ recurrings: [salaryRecurring({ id: 'r', dueDay: 5 })] }));
		expect(cycle).toEqual({
			start: '2026-12-05',
			end: '2027-01-04',
			daysRemaining: 21,
			salary: '2026-12-05',
			noNextIncome: false
		});
	});

	test('dois salários no mês: o segundo fecha o ciclo do primeiro', () => {
		const { cycle } = cycleOf(
			input({ transactions: [salaryTransaction('a', '2026-12-05', 1000), salaryTransaction('b', '2026-12-20', 300)] })
		);
		expect(cycle).toMatchObject({ start: '2026-12-05', end: '2026-12-19', salary: '2026-12-05' });
	});

	test('salário no dia 31 pula fevereiro e ainda encerra o ciclo', () => {
		const { cycle } = cycleOf(
			input({ month: '2026-01', asOf: '2026-01-31', recurrings: [salaryRecurring({ id: 'r', dueDay: 31 })] })
		);
		expect(cycle.start).toBe('2026-01-31');
		expect(cycle.end).toBe('2026-03-30');
		expect(cycle.salary).toBe('2026-01-31');
		expect(cycle.noNextIncome).toBe(false);
	});

	test('fevereiro sem dia 31 fica sem salário e vira mês civil', () => {
		const { cycle } = cycleOf(
			input({ month: '2026-02', asOf: '2026-02-15', recurrings: [salaryRecurring({ id: 'r', dueDay: 31 })] })
		);
		expect(cycle.start).toBe('2026-02-01');
		expect(cycle.end).toBe('2026-03-30');
		expect(cycle.salary).toBeNull();
	});

	test('mês sem salário é o mês civil, inclusive sem próximo', () => {
		const { cycle } = cycleOf(input({}));
		expect(cycle).toEqual({
			start: '2026-12-01',
			end: '2026-12-31',
			daysRemaining: 17,
			salary: null,
			noNextIncome: true
		});
	});

	test('consulta antes do início não infla os dias restantes', () => {
		const recurrings = [salaryRecurring({ id: 'r', dueDay: 5 })];
		const early = cycleOf(input({ asOf: '2026-11-20', recurrings })).cycle;
		const firstDay = cycleOf(input({ asOf: '2026-12-05', recurrings })).cycle;
		expect(early.daysRemaining).toBe(firstDay.daysRemaining);
		expect(early.daysRemaining).toBe(31);
	});

	test('depois do fim os dias restantes param em zero', () => {
		const recurrings = [salaryRecurring({ id: 'r', dueDay: 5 })];
		const { cycle } = cycleOf(input({ asOf: '2027-01-10', recurrings }));
		expect(cycle.end).toBe('2027-01-04');
		expect(cycle.daysRemaining).toBe(0);
	});
});

describe('o calendário de salários segue a ordem de consulta do CLI', () => {
	test('recorrência encerrada não aparece em mês nenhum', () => {
		const recurrings = [salaryRecurring({ id: 'r', dueDay: 5, endsOn: '2026-12-04' })];
		expect(salaryDatesInMonth({ recurrings, forecasts: [] }, '2026-12')).toEqual([]);
		expect(cycleOf(input({ recurrings })).cycle.salary).toBeNull();
	});

	test('o real do mês esconde os planejados, como no CLI', () => {
		const recurrings = [salaryRecurring({ id: 'r', dueDay: 5, amount: 800000 })];
		const transactions = [salaryTransaction('t', '2026-12-08', 1000000)];
		expect(salaryDatesInMonth({ recurrings, forecasts: [], transactions }, '2026-12')).toEqual([
			'2026-12-08'
		]);
	});

	test('recorrência inativa não entra no calendário', () => {
		const recurrings = [salaryRecurring({ id: 'r', dueDay: 5, active: false })];
		expect(salaryDatesInMonth({ recurrings, forecasts: [] }, '2026-12')).toEqual([]);
	});

	test('previsão mensal do dia 31 some em fevereiro e volta em janeiro', () => {
		const forecasts = [salaryForecast({ id: 'f', date: '2026-12-31' })];
		expect(salaryDatesInMonth({ recurrings: [], forecasts }, '2027-01')).toEqual(['2027-01-31']);
		expect(salaryDatesInMonth({ recurrings: [], forecasts }, '2027-02')).toEqual([]);
	});

	test('previsão diária não é um dia de salário', () => {
		const daily: Forecast = {
			id: 'd',
			name: 'Diário',
			amount: 5000,
			type: 'income',
			frequency: 'daily',
			weekdays: [1, 2, 3, 4, 5],
			date: '2026-12-01',
			category: 'salary'
		};
		expect(salaryDatesInMonth({ recurrings: [], forecasts: [daily] }, '2026-12')).toEqual([]);
	});

	test('recorrência e previsão no mesmo dia aparecem uma vez só', () => {
		const recurrings = [salaryRecurring({ id: 'r', dueDay: 5 })];
		const forecasts = [salaryForecast({ id: 'f', date: '2026-12-05', amount: 1 })];
		expect(salaryDatesInMonth({ recurrings, forecasts }, '2026-12')).toEqual(['2026-12-05']);
	});

	test('o real de um mês encerra o ciclo do planejado do mês anterior', () => {
		const { cycle, calendar } = cycleOf(
			input({
				transactions: [salaryTransaction('real', '2027-01-03', 900000)],
				recurrings: [salaryRecurring({ id: 'r', dueDay: 5 })]
			})
		);
		expect(calendar).toEqual(['2026-12-05', '2027-01-03']);
		expect(cycle.start).toBe('2026-12-05');
		expect(cycle.end).toBe('2027-01-02');
	});

	test('o real de dois meses vence os dois planejados', () => {
		const { cycle } = cycleOf(
			input({
				month: '2026-12',
				asOf: '2026-12-15',
				transactions: [
					salaryTransaction('a', '2026-12-05', 1000000),
					salaryTransaction('b', '2027-01-03', 900000)
				],
				recurrings: [salaryRecurring({ id: 'r', dueDay: 5 })]
			})
		);
		expect(cycle.end).toBe('2027-01-02');
	});
});

describe('a renda base prefere o real ao planejado', () => {
	test('real vence o planejado do mesmo mês', () => {
		const recurrings = [salaryRecurring({ id: 'r', dueDay: 5 })];
		const transactions = [salaryTransaction('t', '2026-12-05', 700000)];
		const source = input({ recurrings, transactions });
		const { cycle } = cycleOf(source);
		expect(baseIncome(source, cycle)).toEqual({ amount: 700000, source: 'real' });
	});

	test('só planejado deixa a renda planejada', () => {
		const source = input({ recurrings: [salaryRecurring({ id: 'r', dueDay: 5, amount: 800000 })] });
		const { cycle } = cycleOf(source);
		expect(baseIncome(source, cycle)).toEqual({ amount: 800000, source: 'planned' });
	});

	test('mês sem salário devolve renda zero de origem none', () => {
		const source = input({});
		const { cycle } = cycleOf(source);
		expect(cycle.salary).toBeNull();
		expect(baseIncome(source, cycle)).toEqual({ amount: 0, source: 'none' });
	});

	test('salaryDate fixada escolhe o real exato e ignora o planejado', () => {
		const recurrings = [salaryRecurring({ id: 'r', dueDay: 5, amount: 1000000 })];
		const transactions = [salaryTransaction('t', '2026-12-10', 650000)];
		const source = input({ recurrings, transactions, salaryDate: '2026-12-10' });
		const { cycle } = cycleOf(source);
		expect(cycle).toMatchObject({ start: '2026-12-10', salary: '2026-12-10' });
		expect(baseIncome(source, cycle)).toEqual({ amount: 650000, source: 'real' });
	});

	test('salaryDate anterior ao real cai no primeiro real', () => {
		const transactions = [salaryTransaction('t', '2026-12-10', 650000)];
		const source = input({ transactions, salaryDate: '2026-12-01' });
		const { cycle } = cycleOf(source);
		expect(baseIncome(source, cycle)).toEqual({ amount: 650000, source: 'real' });
	});

	test('salaryDate fixada sem salário nenhum abre a janela mas não declara salário', () => {
		const source = input({ salaryDate: '2026-12-10' });
		const { cycle, calendar } = cycleOf(source);
		expect(calendar).toEqual(['2026-12-10']);
		expect(cycle.start).toBe('2026-12-10');
		expect(cycle.end).toBe('2026-12-31');
		expect(cycle.salary).toBeNull();
		expect(baseIncome(source, cycle)).toEqual({ amount: 0, source: 'none' });
	});
});

describe('o próximo salário é o real mais próximo, senão o planejado', () => {
	test('real depois da abertura vence o planejado', () => {
		const recurrings = [salaryRecurring({ id: 'r', dueDay: 5 })];
		const transactions = [
			salaryTransaction('a', '2026-12-05', 1000000),
			salaryTransaction('b', '2027-01-08', 900000)
		];
		const source = input({ recurrings, transactions });
		expect(nextSalaryDate(source, '2026-12-05')).toBe('2027-01-08');
	});

	test('sem real, o planejado vem do mês seguinte', () => {
		const source = input({ recurrings: [salaryRecurring({ id: 'r', dueDay: 5 })] });
		expect(nextSalaryDate(source, '2026-12-05')).toBe('2027-01-05');
	});

	test('sem salário algum devolve null', () => {
		expect(nextSalaryDate(input({}), '2026-12-05')).toBeNull();
	});
});

describe('a janela do cartão acompanha a competência do ciclo', () => {
	const cycle: Cycle = {
		start: '2026-12-05',
		end: '2027-01-04',
		daysRemaining: 21,
		salary: '2026-12-05',
		noNextIncome: false
	};

	test('salário na abertura ainda deixa a janela começar no dia 1', () => {
		expect(cardWindow({ cycle, salaryDates: ['2026-12-05'], month: '2026-12' })).toEqual({
			start: '2026-12-01',
			end: '2027-01-04'
		});
	});

	test('salário já pago antes da abertura prende a janela ao ciclo', () => {
		expect(cardWindow({ cycle, salaryDates: ['2026-12-01'], month: '2026-12' })).toEqual({
			start: '2026-12-05',
			end: '2027-01-04'
		});
	});

	test('sem salário no mês a janela é o mês civil truncado no ciclo', () => {
		expect(cardWindow({ cycle, salaryDates: [], month: '2026-12' })).toEqual({
			start: '2026-12-01',
			end: '2027-01-04'
		});
	});

	test('o fim é sempre o fim do ciclo, não o do mês', () => {
		const window = cardWindow({ cycle, salaryDates: ['2026-12-05'], month: '2026-12' });
		expect(window.end).toBe(cycle.end);
		expect(window.end).not.toBe(lastDayOfMonth('2027-01'));
	});
});
