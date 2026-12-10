import { expect, test } from 'bun:test';
import { expectEqual } from './expect';

function message(run: () => void): string {
	try {
		run();
	} catch (error) {
		return error instanceof Error ? error.message : String(error);
	}
	throw new Error('esperava uma falha de comparação');
}

test('a comparação aceita valores iguais e ignora a ordem dos campos', () => {
	expectEqual({ a: 1, b: ['x', { c: true }] }, { b: ['x', { c: true }], a: 1 }, 'saldo');
});

test('a comparação nomeia o campo divergente', () => {
	const text = message(() => expectEqual({ total: 10, lines: [1, 2] }, { total: 11, lines: [1, 2] }, 'razão'));
	expect(text).toContain('razão');
	expect(text).toContain('total');
	expect(text).toContain('esperado 11');
	expect(text).toContain('recebido 10');
});

test('a comparação nomeia o índice divergente e o campo ausente', () => {
	const extra = message(() =>
		expectEqual({ lines: [{ id: 't1', amount: 5 }] }, { lines: [] }, 'razão')
	);
	expect(extra).toContain('lines.length');
	expect(extra).toContain('lines[0]: elemento extra');

	const missing = message(() => expectEqual({ lines: [{}] }, { lines: [{ id: 't1' }] }, 'razão'));
	expect(missing).toContain('lines[0].id');
	expect(missing).toContain('ausente no recebido');
});

test('a comparação mostra os dois lados completos', () => {
	const text = message(() => expectEqual({ a: 1 }, { a: 2 }, 'contrato'));
	expect(text).toContain('"a":2');
	expect(text).toContain('"a":1');
});
