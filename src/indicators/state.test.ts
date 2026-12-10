import { expect, test } from 'bun:test';
import { balanceState, usageState } from './state';

test('o uso do limite troca de cor nos limiares', () => {
	expect(usageState(80)).toBe('green');
	expect(usageState(80.01)).toBe('yellow');
	expect(usageState(100)).toBe('yellow');
	expect(usageState(100.01)).toBe('red');
	expect(balanceState(0)).toBe('green');
	expect(balanceState(-5000)).toBe('green');
	expect(balanceState(900000)).toBe('green');
});
