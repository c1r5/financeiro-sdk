import { expect, test } from 'bun:test';
import { DomainError } from '../ledger/domain/error';
import { validateSettings } from './settings';

test('a configuração exige percentuais que somam 100', () => {
	const validated = validateSettings({
		currency: 'BRL',
		split: { general: 70, debts: 20, reserve: 10 },
		safetyMargin: 10000,
		installments: 'block'
	});
	expect(validated.safetyMargin).toBe(10000);
	expect(validated.split.general + validated.split.debts + validated.split.reserve).toBe(100);

	expect(() =>
		validateSettings({
			currency: 'BRL',
			split: { general: 70, debts: 20, reserve: 20 },
			safetyMargin: 10000,
			installments: 'block'
		})
	).toThrow(DomainError);
});
