import { expect, test } from 'bun:test';
import { CONTRACT, REQUIREMENTS, conformance } from './contract';

test('o contrato declara exigências sem repetição', () => {
	expect(Number.isInteger(CONTRACT) && CONTRACT > 0).toBe(true);
	expect([...new Set(REQUIREMENTS)]).toEqual([...REQUIREMENTS]);
	expect([...REQUIREMENTS]).toEqual(['ledger', 'calendar', 'errors', 'card-competence', 'card-installment']);
});

test('a conformidade sem cobertura devolve todos os faltantes na ordem do contrato', () => {
	expect(conformance([])).toEqual({ ok: false, missing: [...REQUIREMENTS] });
});

test('a cobertura total devolve conformidade', () => {
	expect(conformance([...REQUIREMENTS])).toEqual({ ok: true, missing: [] });
});

test('a conformidade ignora duplicatas e entradas desconhecidas', () => {
	expect(conformance(['ledger', 'ledger', 'cycle'])).toEqual({
		ok: false,
		missing: ['calendar', 'errors', 'card-competence', 'card-installment']
	});
	expect(
		conformance([
			'errors',
			'ledger',
			'ledger',
			'calendar',
			'card-competence',
			'card-installment',
			'cycle'
		])
	).toEqual({
		ok: true,
		missing: []
	});
});
