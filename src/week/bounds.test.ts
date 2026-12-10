import { describe, expect, test } from 'bun:test';
import { weekBounds } from './bounds';

describe('os limites da semana', () => {
	const cycle = { start: '2026-12-05', end: '2027-01-04' };

	test('em `cycle` o sábado de abertura cai no primeiro bloco, que fecha sete dias depois', () => {
		expect(weekBounds(cycle, '2026-12-05', 'cycle')).toEqual({
			start: '2026-12-05',
			end: '2026-12-11',
			days: 7
		});
		expect(weekBounds(cycle, '2026-12-11', 'cycle').start).toBe('2026-12-05');
		expect(weekBounds(cycle, '2026-12-12', 'cycle').start).toBe('2026-12-12');
	});

	test('a semana que passaria do fim do ciclo é cortada na véspera do próximo salário', () => {
		// A semana de segunda 12-14 terminaria em 12-20; o ciclo fecha em 12-19.
		const last = weekBounds({ start: '2026-12-05', end: '2026-12-19' }, '2026-12-14', 'mon');
		expect(last).toEqual({ start: '2026-12-14', end: '2026-12-19', days: 6 });
		// Em `cycle`, o último bloco começa em 12-19 e não chega a ter sete dias.
		expect(weekBounds({ start: '2026-12-05', end: '2026-12-19' }, '2026-12-19', 'cycle')).toEqual({
			start: '2026-12-19',
			end: '2026-12-19',
			days: 1
		});
	});

	test('em `mon` a semana começa na segunda anterior, mesmo numa quarta-feira', () => {
		// 2027-01-13 é quarta: a segunda é 2027-01-11.
		expect(weekBounds({ start: '2027-01-05', end: '2027-02-04' }, '2027-01-13', 'mon')).toEqual({
			start: '2027-01-11',
			end: '2027-01-17',
			days: 7
		});
	});

	test('o domingo pertence à semana que começou seis dias antes', () => {
		expect(weekBounds(cycle, '2026-12-06', 'mon').start).toBe('2026-12-05');
		expect(weekBounds(cycle, '2026-12-13', 'mon').start).toBe('2026-12-07');
	});

	test('em `mon` a segunda anterior ao ciclo sobe para o início dele', () => {
		// 2026-12-03 é quinta; a segunda seria 2026-11-30, antes do ciclo.
		expect(weekBounds(cycle, '2026-12-03', 'mon')).toEqual({
			start: '2026-12-05',
			end: '2026-12-11',
			days: 7
		});
	});

	test('`asOf` fora do ciclo é limitado às pontas antes da conta', () => {
		expect(weekBounds(cycle, '2026-01-01', 'cycle').start).toBe('2026-12-05');
		// Clamp em 2027-01-04, que é segunda: 30 dias dividem em quatro blocos
		// cheios e um terceiro dia de bloco, cortado no fim do ciclo.
		expect(weekBounds(cycle, '2027-06-01', 'cycle')).toEqual({
			start: '2027-01-02',
			end: '2027-01-04',
			days: 3
		});
		expect(weekBounds(cycle, '2027-06-01', 'mon')).toEqual({
			start: '2027-01-04',
			end: '2027-01-04',
			days: 1
		});
	});

	test('um ciclo de um dia devolve a própria data', () => {
		const single = { start: '2026-12-10', end: '2026-12-10' };
		expect(weekBounds(single, '2026-12-10', 'mon')).toEqual({
			start: '2026-12-10',
			end: '2026-12-10',
			days: 1
		});
		expect(weekBounds(single, '2026-12-10', 'cycle').days).toBe(1);
	});
});
