import { describe, expect, test } from 'bun:test';
import { addDays } from '../calendar';
import type { ProjectedDay } from '../projection/projection';
import { runway } from './runway';

const AS_OF = '2026-12-05';
const MARGIN = 10_000;
const ESSENTIAL = 240_000;

function series(balances: number[]): ProjectedDay[] {
	return balances.map((projectedBalance, index) => ({
		date: addDays(AS_OF, index),
		projectedBalance,
		events: []
	}));
}

describe('o runway', () => {
	test('essencial 240000 cobre 37 dias até o primeiro saldo negativo', () => {
		const balances = Array.from({ length: 36 }, () => 10_000).concat([-50_000, 0, 5_000]);
		expect(
			runway({
				projected: series(balances),
				available: 300_000,
				essentialMonthly: ESSENTIAL,
				safetyMargin: MARGIN,
				asOf: AS_OF
			})
		).toEqual({
			lowest: { date: '2027-01-10', balance: -50_000, daysFromAsOf: 37 },
			status: 'shortfall',
			gap: 60_000,
			dailyReduction: 1_622,
			fixedMonthly: 240_000,
			dailyFixed: 8_000,
			cashDays: 37,
			runwayDays: 37,
			warnings: []
		});
	});

	test('caixa 900000 com menor saldo 250000 fica safe e cashDays 112', () => {
		expect(
			runway({
				projected: series([900_000, 400_000, 250_000, 300_000]),
				available: 900_000,
				essentialMonthly: ESSENTIAL,
				safetyMargin: MARGIN,
				asOf: AS_OF
			})
		).toEqual({
			lowest: { date: '2026-12-07', balance: 250_000, daysFromAsOf: 3 },
			status: 'safe',
			gap: 0,
			dailyReduction: 0,
			fixedMonthly: 240_000,
			dailyFixed: 8_000,
			cashDays: 112,
			runwayDays: null,
			warnings: []
		});
	});

	test('menor saldo 5000 com margem 10000 fica tight', () => {
		expect(
			runway({
				projected: series([12_000, 5_000, 8_000]),
				available: 12_000,
				essentialMonthly: ESSENTIAL,
				safetyMargin: MARGIN,
				asOf: AS_OF
			})
		).toEqual({
			lowest: { date: '2026-12-06', balance: 5_000, daysFromAsOf: 2 },
			status: 'tight',
			gap: 5_000,
			dailyReduction: 2_500,
			fixedMonthly: 240_000,
			dailyFixed: 8_000,
			cashDays: 1,
			runwayDays: null,
			warnings: []
		});
	});

	test('caixa negativo zera runwayDays e avisa negative_available', () => {
		expect(
			runway({
				projected: series([-20_000, -10_000, 0]),
				available: -20_000,
				essentialMonthly: ESSENTIAL,
				safetyMargin: MARGIN,
				asOf: AS_OF
			})
		).toEqual({
			lowest: { date: AS_OF, balance: -20_000, daysFromAsOf: 1 },
			status: 'shortfall',
			gap: 30_000,
			dailyReduction: 30_000,
			fixedMonthly: 240_000,
			dailyFixed: 8_000,
			cashDays: 0,
			runwayDays: 0,
			warnings: ['negative_available']
		});
	});

	test('menor saldo no último dia avisa lowest_at_horizon', () => {
		expect(
			runway({
				projected: series([400_000, 300_000, 250_000]),
				available: 400_000,
				essentialMonthly: ESSENTIAL,
				safetyMargin: MARGIN,
				asOf: AS_OF
			})
		).toEqual({
			lowest: { date: '2026-12-07', balance: 250_000, daysFromAsOf: 3 },
			status: 'safe',
			gap: 0,
			dailyReduction: 0,
			fixedMonthly: 240_000,
			dailyFixed: 8_000,
			cashDays: 50,
			runwayDays: null,
			warnings: ['lowest_at_horizon']
		});
	});

	test('essencial zero zera dailyFixed, cashDays fica nulo e avisa no_fixed_costs', () => {
		expect(
			runway({
				projected: series([900_000, 400_000, 250_000, 300_000]),
				available: 900_000,
				essentialMonthly: 0,
				safetyMargin: MARGIN,
				asOf: AS_OF
			})
		).toEqual({
			lowest: { date: '2026-12-07', balance: 250_000, daysFromAsOf: 3 },
			status: 'safe',
			gap: 0,
			dailyReduction: 0,
			fixedMonthly: 0,
			dailyFixed: 0,
			cashDays: null,
			runwayDays: null,
			warnings: ['no_fixed_costs']
		});
	});

	test('sem ciclo fechado avisa no_history e mantém o custo planejado', () => {
		expect(
			runway({
				projected: series([900_000, 400_000, 250_000, 300_000]),
				available: 900_000,
				essentialMonthly: ESSENTIAL,
				safetyMargin: MARGIN,
				asOf: AS_OF,
				hasHistory: false
			})
		).toEqual({
			lowest: { date: '2026-12-07', balance: 250_000, daysFromAsOf: 3 },
			status: 'safe',
			gap: 0,
			dailyReduction: 0,
			fixedMonthly: 240_000,
			dailyFixed: 8_000,
			cashDays: 112,
			runwayDays: null,
			warnings: ['no_history']
		});
	});

	test('sem histórico e sem custo planejado junta no_history e no_fixed_costs', () => {
		expect(
			runway({
				projected: series([900_000, 400_000, 250_000, 300_000]),
				available: 900_000,
				essentialMonthly: 0,
				safetyMargin: MARGIN,
				asOf: AS_OF,
				hasHistory: false
			}).warnings
		).toEqual(['no_history', 'no_fixed_costs']);
	});

	test('empate no menor saldo fica com o primeiro dia', () => {
		expect(
			runway({
				projected: series([300_000, 100_000, 100_000]),
				available: 300_000,
				essentialMonthly: ESSENTIAL,
				safetyMargin: MARGIN,
				asOf: AS_OF
			}).lowest
		).toEqual({ date: '2026-12-06', balance: 100_000, daysFromAsOf: 2 });
	});
});
