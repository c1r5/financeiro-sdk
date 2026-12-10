import { describe, expect, test } from 'bun:test';
import {
	addDays,
	advanceMonth,
	billingDays,
	clampDate,
	daysApart,
	daysBetween,
	daysInMonth,
	daysUntil,
	lastDayOfMonth,
	monthsBetween,
	parts,
	previousMonth,
	utcDate,
	weekday,
	weekMonday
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

describe('daysBetween, daysApart e daysUntil', () => {
	test('daysBetween é assinado', () => {
		expect(daysBetween('2026-03-01', '2026-03-11')).toBe(10);
		expect(daysBetween('2026-03-11', '2026-03-01')).toBe(-10);
		expect(daysBetween('2026-03-01', '2026-03-01')).toBe(0);
	});

	test('daysBetween conta a virada de ano e o dia extra de fevereiro', () => {
		expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
		expect(daysBetween('2024-02-28', '2024-03-01')).toBe(2);
		expect(daysBetween('2025-02-28', '2025-03-01')).toBe(1);
	});

	test('daysApart é a distância absoluta', () => {
		expect(daysApart('2026-03-01', '2026-03-11')).toBe(10);
		expect(daysApart('2026-03-11', '2026-03-01')).toBe(10);
	});

	test('daysUntil nunca é negativo', () => {
		expect(daysUntil('2026-03-01', '2026-03-11')).toBe(10);
		expect(daysUntil('2026-03-11', '2026-03-01')).toBe(0);
		expect(daysUntil('2026-03-01', '2026-03-01')).toBe(0);
	});
});

describe('clampDate', () => {
	test('mantém a data quando ela não passa do limite', () => {
		expect(clampDate('2026-03-05', '2026-03-10')).toBe('2026-03-05');
		expect(clampDate('2026-03-10', '2026-03-10')).toBe('2026-03-10');
	});

	test('dia 31 corta no limite de um mês de 30 dias', () => {
		expect(clampDate('2026-05-31', lastDayOfMonth('2026-04'))).toBe('2026-04-30');
		expect(clampDate('2026-03-31', '2026-04-30')).toBe('2026-03-31');
	});
});

describe('weekMonday', () => {
	test('os sete dias de uma mesma semana apontam para a mesma segunda', () => {
		const monday = '2026-12-07';
		const week = Array.from({ length: 7 }, (_, index) => addDays(monday, index));
		expect(week.map(weekMonday)).toEqual(week.map(() => monday));
	});

	test('domingo volta seis dias, para a segunda anterior', () => {
		expect(weekMonday('2026-12-13')).toBe('2026-12-07');
		expect(weekday('2026-12-13')).toBe(0);
		expect(weekMonday('2026-12-07')).toBe('2026-12-07');
	});

	test('a segunda é sempre o resultado, mesmo atravessando o mês', () => {
		expect(weekday(weekMonday('2026-03-01'))).toBe(1);
		expect(weekMonday('2026-03-01')).toBe('2026-02-23');
		expect(weekMonday('2026-01-01')).toBe('2025-12-29');
	});
});

describe('billingDays', () => {
	test('a janela vai do dia seguinte ao fechamento anterior até o fechamento do mês', () => {
		expect(billingDays('2026-03', 20)).toEqual({ start: '2026-02-21', end: '2026-03-20' });
	});

	test('atravessa o ano com a janela do fechamento', () => {
		expect(billingDays('2027-01', 20)).toEqual({ start: '2026-12-21', end: '2027-01-20' });
		expect(billingDays('2026-12', 20)).toEqual({ start: '2026-11-21', end: '2026-12-20' });
	});

	test('dia 31 em mês de 30 dias satura no último dia, sem lançar', () => {
		expect(billingDays('2026-04', 31)).toEqual({ start: '2026-04-01', end: '2026-04-30' });
		expect(billingDays('2026-02', 31)).toEqual({ start: '2026-02-01', end: '2026-02-28' });
	});

	test('fechamento no último dia do mês deixa a janela fechada no dia', () => {
		expect(billingDays('2026-02', 28)).toEqual({ start: '2026-01-29', end: '2026-02-28' });
	});
});

describe('vencimento em fim de semana não desloca para dia útil', () => {
	// 2026-09-12 é sábado e 2026-09-13 é domingo. A data civil é devolvida
	// intacta: nenhuma regra de dia útil entra aqui sem decisão explícita.
	const saturday = '2026-09-12';
	const sunday = '2026-09-13';

	test('as datas fixadas caem de fato no fim de semana', () => {
		expect(weekday(saturday)).toBe(6);
		expect(weekday(sunday)).toBe(0);
	});

	test('clampDate devolve a data de sábado e de domingo sem mover', () => {
		expect(clampDate(saturday, '2026-09-30')).toBe(saturday);
		expect(clampDate(sunday, '2026-09-30')).toBe(sunday);
	});

	test('billingDays fecha no sábado quando o fechamento cai nele', () => {
		expect(billingDays('2026-09', 12).end).toBe(saturday);
		expect(billingDays('2026-05', 17).end).toBe('2026-05-17');
		expect(weekday('2026-05-17')).toBe(0);
	});
});
