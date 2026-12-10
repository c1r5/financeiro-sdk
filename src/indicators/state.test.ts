import { expect, test } from 'bun:test';
import { usageState } from './state';

test('o uso do limite troca de cor nos limiares', () => {
	expect(usageState(80)).toBe('green');
	expect(usageState(80.01)).toBe('yellow');
	expect(usageState(100)).toBe('yellow');
	expect(usageState(100.01)).toBe('red');
});
