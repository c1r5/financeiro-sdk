import { expect, test } from 'bun:test';
import { isExcluded, withinWindow } from './window';

/** Previsão mensal que começa no dia 31: a vigência não depende do dia existir. */
const monthlyFromDay31 = { startsOn: '2026-01-31', endsOn: '2026-05-31' };

test('a vigência inclui os dois extremos e vale no próprio dia de início', () => {
	expect(withinWindow('2026-01-31', monthlyFromDay31.startsOn, monthlyFromDay31.endsOn)).toBe(true);
	expect(withinWindow('2026-03-31', monthlyFromDay31.startsOn, monthlyFromDay31.endsOn)).toBe(true);
	expect(withinWindow('2026-05-31', monthlyFromDay31.startsOn, monthlyFromDay31.endsOn)).toBe(true);
});

test('a vigência recusa o dia anterior ao início e o dia seguinte ao fim', () => {
	expect(withinWindow('2026-01-30', monthlyFromDay31.startsOn, monthlyFromDay31.endsOn)).toBe(false);
	expect(withinWindow('2026-06-01', monthlyFromDay31.startsOn, monthlyFromDay31.endsOn)).toBe(false);
});

test('sem fim declarado só o limite inferior vale', () => {
	expect(withinWindow('2026-01-31', '2026-01-31', undefined)).toBe(true);
	expect(withinWindow('2030-12-31', '2026-01-31', undefined)).toBe(true);
	expect(withinWindow('2026-01-30', '2026-01-31', undefined)).toBe(false);
});

test('o fim igual ao próprio dia ainda vale e o dia seguinte não', () => {
	expect(withinWindow('2026-04-10', '2026-01-01', '2026-04-10')).toBe(true);
	expect(withinWindow('2026-04-11', '2026-01-01', '2026-04-10')).toBe(false);
});

test('a exclusão é pertinência simples e a lista vazia ou ausente não exclui nada', () => {
	const excluded = ['2026-03-04'];
	expect(isExcluded('2026-03-04', excluded)).toBe(true);
	expect(isExcluded('2026-03-05', excluded)).toBe(false);
	expect(isExcluded('2026-03-04', [])).toBe(false);
	expect(isExcluded('2026-03-04', undefined)).toBe(false);
});
