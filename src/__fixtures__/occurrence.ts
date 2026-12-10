import type { Forecast } from '../forecast/forecast';
import type { Recurring } from '../recurring/recurring';

/** Previsão mensal que começa no dia 31: fevereiro não tem o dia e fica de fora. */
export const MONTHLY_FROM_DAY_31: Forecast = {
	id: 'fc_31',
	name: 'Mensalidade',
	amount: 20000,
	type: 'expense',
	frequency: 'monthly',
	date: '2026-01-31',
	category: 'education'
};

/** Previsão diária de dias úteis com a quarta-feira `2026-03-04` excluída. */
export const BUSINESS_DAYS_WITH_EXCLUSION: Forecast = {
	id: 'fc_uteis',
	name: 'Almoço',
	amount: 3500,
	type: 'expense',
	frequency: 'daily',
	weekdays: [1, 2, 3, 4, 5],
	date: '2026-03-02',
	excludedDates: ['2026-03-04'],
	category: 'food'
};

/**
 * Recorrência e previsão com a mesma vigência, `[2026-01-01, 2026-05-10]` no
 * dia 15. Dentro da janela as duas aceitam; depois do fim as duas recusam.
 */
export const SHARED_WINDOW_INSIDE = '2026-04-15';
export const SHARED_WINDOW_OUTSIDE = '2026-05-15';

export const sharedWindowRecurring: Recurring = {
	id: 'rec_janela',
	name: 'Assinatura',
	category: 'subscriptions',
	type: 'expense',
	expectedAmount: 5000,
	dueDay: 15,
	startsOn: '2026-01-01',
	endsOn: '2026-05-10',
	accountId: 'acc_a',
	active: true,
	statusByMonth: {},
	createdAt: '2026-01-01T12:00:00.000Z'
};

export const sharedWindowForecast: Forecast = {
	id: 'fc_janela',
	name: 'Assinatura',
	amount: 5000,
	type: 'expense',
	frequency: 'monthly',
	date: '2026-01-15',
	endsOn: '2026-05-10',
	category: 'subscriptions'
};
