import { expect, test } from 'bun:test';
import { DomainError } from '../ledger/domain/error';
import { validarConfiguracao } from './settings';

test('a configuração exige percentuais que somam 100', () => {
	const validated = validarConfiguracao({
		currency: 'BRL',
		split: { general: 70, debts: 20, reserve: 10 },
		safetyMargin: 10000
	});
	expect(validated.safetyMargin).toBe(10000);
	expect(validated.split.general + validated.split.debts + validated.split.reserve).toBe(100);

	expect(() =>
		validarConfiguracao({
			currency: 'BRL',
			split: { general: 70, debts: 20, reserve: 20 },
			safetyMargin: 10000
		})
	).toThrow(DomainError);
});
