import { expect, test } from 'bun:test';
import { estadoDoSaldo, estadoDoUso } from './state';

test('o uso do limite troca de cor nos limiares', () => {
	expect(estadoDoUso(80)).toBe('green');
	expect(estadoDoUso(80.01)).toBe('yellow');
	expect(estadoDoUso(100)).toBe('yellow');
	expect(estadoDoUso(100.01)).toBe('red');
	expect(estadoDoSaldo(0)).toBe('green');
	expect(estadoDoSaldo(-5000)).toBe('green');
	expect(estadoDoSaldo(900000)).toBe('green');
});
