import { expect, test } from 'bun:test';
import { daysInMonth } from '../calendar';
import type { Recurring } from '../recurring/recurring';
import { invoiceDueInMonth } from '../card/competence';
import { occurrenceDate } from '../recurring/occurrence';
import { invoiceEvents, projectBalance } from '../projection/projection';
import { expectEqual } from './expect';
import {
	expiredGym,
	expectedDaysWithEvents,
	expectedLateCardDays,
	expectedProjectionDays,
	futureSubscription,
	lateCard,
	lateCardParams,
	projectionCard,
	projectionHorizonDays,
	projectionLowestDay,
	projectionParams,
	projectionStartsOn,
	projectionTransactions
} from './projection';

const byDate = (days: ReturnType<typeof projectBalance>, date: string) =>
	days.find((day) => day.date === date);

/** `occurrenceDate` como era antes do #36: só o dia do mês, sem vigência. */
function legacyOccurrenceDate(recurring: Recurring, monthRef: string): string | null {
	const [year, month] = monthRef.split('-').map(Number);
	if (recurring.dueDay > daysInMonth(year, month)) return null;
	return `${monthRef}-${String(recurring.dueDay).padStart(2, '0')}`;
}

test('a fatura, a recorrência e a previsão do mesmo dia entram na mesma linha', () => {
	const days = projectBalance(projectionParams);
	const sharedDay = byDate(days, '2026-03-25');

	expect(sharedDay?.events.map((event) => event.name)).toEqual([
		'Aluguel',
		'Plano de saúde',
		'Fatura Nubank'
	]);
	expect(sharedDay?.events.map((event) => event.type)).toEqual(['expense', 'expense', 'expense']);
	expect(sharedDay?.projectedBalance).toBe(expectedProjectionDays['2026-03-25'].projectedBalance);

	const invoice = invoiceEvents({
		cards: [projectionCard],
		transactions: projectionTransactions,
		today: projectionStartsOn,
		endDateStr: '2026-03-30'
	});
	expectEqual(
		invoice,
		[
			{
				date: '2026-03-25',
				name: 'Fatura Nubank',
				amount: 40000,
				cardId: projectionCard.id,
				invoiceReference: '2026-03'
			}
		],
		'fatura de março no vencimento'
	);
});

test('o saldo fica negativo no meio do horizonte e volta com a entrada seguinte', () => {
	const days = projectBalance(projectionParams);
	const lowest = days.reduce((lowestSoFar, day) =>
		day.projectedBalance < lowestSoFar.projectedBalance ? day : lowestSoFar
	);

	expect({ date: lowest.date, projectedBalance: lowest.projectedBalance }).toEqual(
		projectionLowestDay
	);
	expect(lowest.projectedBalance).toBeLessThan(0);
	expect(byDate(days, '2026-03-20')?.projectedBalance).toBeGreaterThan(0);
	expect(byDate(days, '2026-03-30')?.projectedBalance).toBeGreaterThan(0);
	expect(days).toHaveLength(projectionHorizonDays + 1);
});

test('o dia sem evento fica de fora quando o chamador filtra', () => {
	const days = projectBalance(projectionParams);
	const withEvents = days.filter((day) => day.events.length > 0);

	expect(withEvents.map((day) => day.date)).toEqual(expectedDaysWithEvents);
	expect(withEvents).toHaveLength(3);
	expect(byDate(days, '2026-03-15')?.events).toEqual([]);
	expect(days).toHaveLength(projectionHorizonDays + 1);
});

test('o dia com dois eventos de tipos diferentes soma os dois sinais', () => {
	const days = projectBalance(projectionParams);
	const mixed = byDate(days, '2026-03-12');

	expect(mixed?.events.map((event) => `${event.name}:${event.type}`)).toEqual([
		'Internet:expense',
		'Freelance:income',
		'Conserto:expense'
	]);
	expect(mixed?.projectedBalance).toBe(53000);
	expect(byDate(days, '2026-03-11')?.projectedBalance).toBe(50000);
});

test('a ocorrência fora da vigência não aparece na projeção, mesmo com dia válido no mês', () => {
	const days = projectBalance(projectionParams);
	const names = days.flatMap((day) => day.events.map((event) => event.name));

	expect(names).not.toContain('Academia');
	expect(names).not.toContain('Assinatura');

	// A Academia vence dia 18 e a Assinatura dia 15: os dois dias estão no horizonte.
	expect(byDate(days, '2026-03-18')?.projectedBalance).toBe(53000);
	expect(byDate(days, '2026-03-15')?.projectedBalance).toBe(53000);

	// O caminho antigo devolvia data para as duas e a projeção as mostraria.
	expect(legacyOccurrenceDate(expiredGym, '2026-03')).toBe('2026-03-18');
	expect(legacyOccurrenceDate(futureSubscription, '2026-03')).toBe('2026-03-15');
	expect(occurrenceDate(expiredGym, '2026-03')).toBeNull();
	expect(occurrenceDate(futureSubscription, '2026-03')).toBeNull();
});

test('a fatura que vence em outro mês continua na série', () => {
	const days = projectBalance(lateCardParams);
	const dayOf = (date: string) => byDate(days, date);

	expect(dayOf('2026-03-25')?.events.map((event) => event.name)).toEqual(['Fatura Cartão 28/5']);
	expect(dayOf('2026-03-25')?.projectedBalance).toBe(expectedLateCardDays['2026-03-25'].projectedBalance);
	expect(dayOf('2026-04-05')?.events.map((event) => event.name)).toEqual(['Fatura Cartão 28/5']);
	expect(dayOf('2026-04-05')?.projectedBalance).toBe(
		expectedLateCardDays['2026-04-05'].projectedBalance
	);

	const invoices = invoiceEvents({
		cards: [lateCard],
		transactions: lateCardParams.transactions,
		today: '2026-03-25'
	});
	expect(invoices.map((event) => `${event.invoiceReference}@${event.date}`)).toEqual([
		'2026-01@2026-03-25',
		'2026-03@2026-04-05'
	]);
	expect(invoiceDueInMonth(lateCard, lateCardParams.transactions, '2026-12', '2026-12-11')).toBeNull();
	expect(
		invoiceEvents({
			cards: [lateCard],
			transactions: lateCardParams.transactions,
			today: '2026-12-11'
		}).map((event) => event.invoiceReference)
	).not.toContain('2026-12');

	// Sem o evento de abril a série fecharia no dobro do saldo inicial menos uma fatura.
	expect(days.at(-1)?.projectedBalance).toBe(-50000);
});
