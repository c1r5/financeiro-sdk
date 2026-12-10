import { expect, test } from 'bun:test';
import { CONTRACT, REQUIREMENTS, conformance } from './contract';

test('o contrato declara exigências sem repetição', () => {
	expect(Number.isInteger(CONTRACT) && CONTRACT > 0).toBe(true);
	expect([...new Set(REQUIREMENTS)]).toEqual([...REQUIREMENTS]);
	expect([...REQUIREMENTS]).toEqual([
		'ledger',
		'calendar',
		'errors',
		'cycle',
		'band',
		'budget',
		'rollover',
		'balance-after'
	]);
});

test('a conformidade sem cobertura devolve todos os faltantes na ordem do contrato', () => {
	expect(conformance([])).toEqual({ ok: false, missing: [...REQUIREMENTS] });
});

test('a cobertura total devolve conformidade', () => {
	expect(conformance([...REQUIREMENTS])).toEqual({ ok: true, missing: [] });
});

test('a conformidade ignora duplicatas e entradas desconhecidas', () => {
	// `fund` é a issue seguinte e ainda não é exigência do contrato: serve de
	// id desconhecido sem nunca colidir com a lista.
	expect(conformance(['ledger', 'ledger', 'fund'])).toEqual({
		ok: false,
		missing: ['calendar', 'errors', 'cycle', 'band', 'budget', 'rollover', 'balance-after']
	});
	expect(
		conformance([
			'errors',
			'cycle',
			'errors',
			'ledger',
			'calendar',
			'band',
			'budget',
			'rollover',
			'balance-after',
			'fund'
		])
	).toEqual({
		ok: true,
		missing: []
	});
});
