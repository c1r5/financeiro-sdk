import { describe, expect, test } from 'bun:test';
import { rolloverBalance, type RolloverInput } from './balance';

const history = [
	{ month: '2026-10', spent: 50000, committed: 0 },
	{ month: '2026-11', spent: 72000, committed: 0 },
	{ month: '2026-12', spent: 40000, committed: 0 }
];

function balance(overrides: Partial<RolloverInput> = {}) {
	return rolloverBalance({
		mode: 'surplus',
		baseCeiling: 60000,
		startMonth: '2026-10',
		asOfMonth: '2026-12',
		history,
		...overrides
	});
}

describe('o envelope da categoria', () => {
	test('o cap padrão é o teto base', () => {
		// Sem `cap`, a sobra de outubro (10000) entra inteira em novembro.
		expect(balance({ asOfMonth: '2026-11' }).carryIn).toBe(10000);
	});

	test('cap 0 desliga a sobra sem desligar o estouro', () => {
		// `surplus` fecha outubro com 10000, mas o carry positivo vira 0; o mês 12
		// então abre com 0 e não com 5000.
		expect(balance({ cap: 0, asOfMonth: '2026-11' })).toEqual({
			carryIn: 0,
			available: 60000,
			carryOut: 0
		});

		// Em `full`, o estouro de novembro passa com cap 0: a sobra de outubro é
		// zerada, então novembro fecha com -12000 e não com -2000.
		expect(balance({ mode: 'full', cap: 0, asOfMonth: '2026-11' })).toEqual({
			carryIn: 0,
			available: 60000,
			carryOut: -12000
		});
		expect(balance({ mode: 'full', cap: 0, asOfMonth: '2026-12' })).toEqual({
			carryIn: -12000,
			available: 48000,
			carryOut: 8000
		});
	});

	test('o estouro negativo nunca é limitado pelo cap', () => {
		const result = rolloverBalance({
			mode: 'full',
			baseCeiling: 60000,
			cap: 5000,
			startMonth: '2026-10',
			asOfMonth: '2026-11',
			history: [
				{ month: '2026-10', spent: 90000, committed: 0 },
				{ month: '2026-11', spent: 0, committed: 0 }
			]
		});
		// Outubro fecha com -30000, abaixo do cap nos dois sentidos: o estouro
		// chega inteiro a novembro.
		expect(result).toEqual({ carryIn: -30000, available: 30000, carryOut: 30000 });
	});

	test('o comprometido desconta igual ao gasto', () => {
		const result = balance({
			asOfMonth: '2026-12',
			history: [
				{ month: '2026-10', spent: 0, committed: 0 },
				{ month: '2026-11', spent: 0, committed: 0 },
				{ month: '2026-12', spent: 40000, committed: 15000 }
			]
		});
		// Outubro e novembro somam 120000 sem gasto; o cap de 60000 segura.
		expect(result).toEqual({ carryIn: 60000, available: 120000, carryOut: 65000 });
	});

	test('sem history, o mês consultado é um mês zerado', () => {
		expect(balance({ history: [] })).toEqual({
			carryIn: 0,
			available: 60000,
			carryOut: 60000
		});
		expect(balance({ mode: 'full', history: [] })).toEqual({
			carryIn: 0,
			available: 60000,
			carryOut: 60000
		});
		expect(balance({ mode: 'none', history: [] })).toEqual({
			carryIn: 0,
			available: 60000,
			carryOut: 0
		});
	});

	test('o mês consultado anterior à janela devolve só ele', () => {
		expect(balance({ asOfMonth: '2026-09' })).toEqual({
			carryIn: 0,
			available: 60000,
			carryOut: 60000
		});
	});

	test('linha de history depois do mês consultado não entra', () => {
		const result = rolloverBalance({
			mode: 'full',
			baseCeiling: 60000,
			startMonth: '2026-10',
			asOfMonth: '2026-10',
			history: [
				{ month: '2026-10', spent: 50000, committed: 0 },
				{ month: '2026-11', spent: 1000, committed: 0 }
			]
		});
		expect(result).toEqual({ carryIn: 0, available: 60000, carryOut: 10000 });
	});

	test('o modo full tem piso -base e não carrega estouro além de um teto', () => {
		// Outubro estoura 90000 (base 60000). O carryOut fica em -90000, mas
		// novembro abre com o piso -60000, então o disponível zera.
		const result = rolloverBalance({
			mode: 'full',
			baseCeiling: 60000,
			startMonth: '2026-10',
			asOfMonth: '2026-11',
			history: [
				{ month: '2026-10', spent: 150000, committed: 0 },
				{ month: '2026-11', spent: 0, committed: 0 }
			]
		});
		expect(result).toEqual({ carryIn: -60000, available: 0, carryOut: 0 });
	});

	test('a sobra já varrida sai do carryOut antes de rolar', () => {
		const input: RolloverInput = {
			mode: 'surplus',
			baseCeiling: 60000,
			startMonth: '2026-11',
			asOfMonth: '2027-01',
			history: [
				{ month: '2026-11', spent: 50000, committed: 0 },
				{ month: '2026-12', spent: 42000, committed: 15000 },
				{ month: '2027-01', spent: 72000, committed: 15000 }
			],
			sweeps: [{ month: '2026-12', amount: 13000 }]
		};
		expect(rolloverBalance({ ...input, asOfMonth: '2026-12' })).toEqual({
			carryIn: 10000,
			available: 70000,
			carryOut: 0
		});
		expect(rolloverBalance(input)).toEqual({ carryIn: 0, available: 60000, carryOut: 0 });
	});

	test('o primeiro mês da janela abre com zero, mesmo com start anterior', () => {
		const result = rolloverBalance({
			mode: 'surplus',
			baseCeiling: 60000,
			startMonth: '2026-01',
			asOfMonth: '2026-10',
			history: [{ month: '2026-10', spent: 50000, committed: 0 }]
		});
		expect(result).toEqual({ carryIn: 0, available: 60000, carryOut: 10000 });
	});
});
