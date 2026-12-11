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
			lowest: { date: '2027-01-10', balance: -50_000 },
			daysToMargin: 37,
			status: 'shortfall',
			runwayDays: 37,
			cashDays: 37,
			dailyFixed: 8_000,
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
			lowest: { date: '2026-12-07', balance: 250_000 },
			daysToMargin: 0,
			status: 'safe',
			runwayDays: null,
			cashDays: 112,
			dailyFixed: 8_000,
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
			lowest: { date: '2026-12-06', balance: 5_000 },
			daysToMargin: 2,
			status: 'tight',
			runwayDays: null,
			cashDays: 1,
			dailyFixed: 8_000,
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
			lowest: { date: AS_OF, balance: -20_000 },
			daysToMargin: 1,
			status: 'shortfall',
			runwayDays: 0,
			cashDays: 0,
			dailyFixed: 8_000,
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
			lowest: { date: '2026-12-07', balance: 250_000 },
			daysToMargin: 0,
			status: 'safe',
			runwayDays: null,
			cashDays: 50,
			dailyFixed: 8_000,
			warnings: ['lowest_at_horizon']
		});
	});

	test('essencial zero zera dailyFixed e avisa no_fixed_costs', () => {
		expect(
			runway({
				projected: series([900_000, 400_000, 250_000, 300_000]),
				available: 900_000,
				essentialMonthly: 0,
				safetyMargin: MARGIN,
				asOf: AS_OF
			})
		).toEqual({
			lowest: { date: '2026-12-07', balance: 250_000 },
			daysToMargin: 0,
			status: 'safe',
			runwayDays: null,
			cashDays: 0,
			dailyFixed: 0,
			warnings: ['no_fixed_costs']
		});
	});
});
