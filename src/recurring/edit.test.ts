import { describe, expect, test } from 'bun:test';
import { DomainError } from '../ledger/domain/error';
import type { TransactionCategory } from '../ledger/domain/transaction';
import { editRecurring, removeRecurring } from './edit';
import { appliesInMonth, createRecurring, markPaid, occurrenceDate, statusInMonth } from './recurring';
import {
	rentDueInMarch,
	rentPaidTwice,
	subscriptionOnDay31
} from '../__fixtures__/recurring-edit';

/** Código do `DomainError` lançado; falha quando nada é lançado. */
function codeOf(run: () => unknown): string {
	try {
		run();
	} catch (error) {
		return (error as DomainError).code;
	}
	throw new Error('esperava um DomainError');
}

const subscription = createRecurring({
	id: 'rec_sub',
	createdAt: '2026-01-05T12:00:00.000Z',
	name: 'Assinatura',
	category: 'subscriptions',
	type: 'expense',
	expectedAmount: 5000,
	dueDay: 5,
	startsOn: '2026-01-01',
	endsOn: '2026-12-31',
	accountId: 'acc_a'
});

describe('reajuste', () => {
	test('o reajuste mantém o valor antigo nos dois pagamentos', () => {
		expect(rentPaidTwice.paidAmountByMonth).toEqual({ '2025-11': 149000, '2025-12': 150000 });

		const renewed = editRecurring(rentPaidTwice, { expectedAmount: 162000 });

		expect(renewed.expectedAmount).toBe(162000);
		expect(renewed.paidAmountByMonth).toEqual({ '2025-11': 149000, '2025-12': 150000 });
		expect(renewed.paidOnByMonth).toEqual({ '2025-11': '2025-11-10', '2025-12': '2025-12-10' });
		expect(renewed.paymentsByMonth).toEqual({
			'2025-11': 'txn_rent_nov',
			'2025-12': 'txn_rent_dec'
		});
		expect(statusInMonth(renewed, '2025-11')).toBe('paid');
		expect(statusInMonth(renewed, '2025-12')).toBe('paid');
	});

	test('o reajuste não reescreve o objeto original', () => {
		const before = structuredClone(rentPaidTwice);
		editRecurring(rentPaidTwice, { expectedAmount: 170000 });
		expect(rentPaidTwice).toEqual(before);
	});

	test('o valor novo é magnitude, como no cadastro', () => {
		expect(editRecurring(rentDueInMarch, { expectedAmount: -162000 }).expectedAmount).toBe(
			162000
		);
	});

	test('recusa valor que não é número finito', () => {
		expect(codeOf(() => editRecurring(rentDueInMarch, { expectedAmount: Number.NaN }))).toBe(
			'invalid_amount'
		);
	});

	test('o reajuste de nome não mexe em nada de pagamento', () => {
		const renamed = editRecurring(rentPaidTwice, { name: 'Aluguel do apartamento' });

		expect(renamed.name).toBe('Aluguel do apartamento');
		expect(renamed.expectedAmount).toBe(rentPaidTwice.expectedAmount);
		expect(renamed.category).toBe(rentPaidTwice.category);
		expect(renamed.dueDay).toBe(rentPaidTwice.dueDay);
		expect(renamed.paidAmountByMonth).toEqual(rentPaidTwice.paidAmountByMonth);
		expect(renamed.paidOnByMonth).toEqual(rentPaidTwice.paidOnByMonth);
		expect(renamed.statusByMonth).toEqual(rentPaidTwice.statusByMonth);
	});
});

describe('fim de vigência', () => {
	test('`endsOn: null` limpa o fim e a recorrência volta a ser indefinida', () => {
		const open = editRecurring(subscription, { endsOn: null });

		expect(open.endsOn).toBeUndefined();
		expect('endsOn' in open).toBe(false);
		expect(appliesInMonth(open, '2030-01')).toBe(true);
	});

	test('`endsOn: null` em recorrência já aberta devolve o mesmo objeto', () => {
		const open = editRecurring(subscription, { endsOn: null });
		expect(editRecurring(open, { endsOn: null })).toBe(open);
	});

	test('`endsOn` ausente não mexe no fim de vigência', () => {
		expect(editRecurring(subscription, { name: 'Assinatura anual' }).endsOn).toBe('2026-12-31');
	});

	test('`endsOn` novo substitui o antigo e fecha a janela', () => {
		const shortened = editRecurring(subscription, { endsOn: '2026-06-30' });

		expect(shortened.endsOn).toBe('2026-06-30');
		expect(appliesInMonth(shortened, '2026-06')).toBe(true);
		expect(appliesInMonth(shortened, '2026-07')).toBe(false);
	});

	test('recusa `endsOn` que não é data civil real', () => {
		expect(codeOf(() => editRecurring(subscription, { endsOn: '2026-02-30' }))).toBe(
			'invalid_civil_date'
		);
	});
});

describe('categoria e dia de vencimento', () => {
	test('a categoria é validada contra o catálogo e estreitada', () => {
		const moved = editRecurring(subscription, { category: 'utilities' });

		expect(moved.category).toBe('utilities');
	});

	test('recusa categoria fora do catálogo', () => {
		expect(
			codeOf(() => editRecurring(subscription, { category: 'cripto' as TransactionCategory }))
		).toBe('unknown_category');
	});

	test('recusa `dueDay` fora de 1..31', () => {
		for (const dueDay of [0, -1, 32, 4.5]) {
			expect(codeOf(() => editRecurring(subscription, { dueDay }))).toBe('invalid_civil_date');
		}
	});

	test('o dia novo muda a data da próxima ocorrência no mês corrente', () => {
		const moved = editRecurring(subscription, { dueDay: 20 });

		expect(occurrenceDate(moved, '2026-03')).toBe('2026-03-20');
	});

	test('o dia novo que não existe no mês deixa a próxima ocorrência para o mês seguinte', () => {
		const late = editRecurring(subscriptionOnDay31, { dueDay: 31 });

		expect(occurrenceDate(late, '2026-04')).toBeNull();
		expect(appliesInMonth(late, '2026-04')).toBe(false);
		expect(occurrenceDate(late, '2026-05')).toBe('2026-05-31');
		expect(appliesInMonth(late, '2026-05')).toBe(true);
	});

	test('o dia novo já vencido no mês corrente conta como pendente, porque o status não tem atraso', () => {
		const moved = editRecurring(rentDueInMarch, { dueDay: 5 });

		expect(occurrenceDate(moved, '2026-03')).toBe('2026-03-05');
		expect(statusInMonth(moved, '2026-03')).toBe('scheduled');
		expect(removeRecurring(moved, { asOf: '2026-03-10' }).pendingInCurrentMonth).toBe(true);
	});
});

describe('edição sem mudança', () => {
	test('nenhum campo diferente devolve o mesmo objeto', () => {
		expect(editRecurring(subscription, {})).toBe(subscription);
	});

	test('valores iguais aos atuais devolvem o mesmo objeto', () => {
		expect(
			editRecurring(subscription, {
				name: subscription.name,
				expectedAmount: subscription.expectedAmount,
				category: subscription.category,
				dueDay: subscription.dueDay,
				endsOn: subscription.endsOn
			})
		).toBe(subscription);
	});
});

describe('remoção', () => {
	test('remoção com pendência no mês devolve true', () => {
		const result = removeRecurring(rentDueInMarch, { asOf: '2026-03-10' });

		expect(result.pendingInCurrentMonth).toBe(true);
		expect(result.recurring.active).toBe(false);
		expect(result.recurring.removedAt).toBe('2026-03-10');
	});

	test('remoção sem pendência devolve false e preserva o histórico', () => {
		const result = removeRecurring(rentPaidTwice, { asOf: '2025-12-20' });

		expect(result.pendingInCurrentMonth).toBe(false);
		expect(result.recurring.active).toBe(false);
		expect(result.recurring.statusByMonth).toEqual(rentPaidTwice.statusByMonth);
		expect(result.recurring.paidOnByMonth).toEqual(rentPaidTwice.paidOnByMonth);
		expect(result.recurring.paidAmountByMonth).toEqual(rentPaidTwice.paidAmountByMonth);
	});

	test('mês fora da vigência não tem pendência', () => {
		const expired = editRecurring(subscription, { endsOn: '2026-06-30' });

		expect(removeRecurring(expired, { asOf: '2026-07-10' }).pendingInCurrentMonth).toBe(false);
	});

	test('mês em que o dia não existe não tem pendência', () => {
		expect(
			removeRecurring(subscriptionOnDay31, { asOf: '2026-04-15' }).pendingInCurrentMonth
		).toBe(false);
	});

	test('remover de novo preserva a data original e não avisa pendência', () => {
		const first = removeRecurring(rentDueInMarch, { asOf: '2026-03-10' });
		const second = removeRecurring(first.recurring, { asOf: '2026-03-20' });

		expect(second.recurring).toBe(first.recurring);
		expect(second.recurring.removedAt).toBe('2026-03-10');
		expect(second.pendingInCurrentMonth).toBe(false);
	});

	test('recusa `asOf` que não é data civil real', () => {
		expect(codeOf(() => removeRecurring(rentDueInMarch, { asOf: '2026-02-30' }))).toBe(
			'invalid_civil_date'
		);
	});

	test('recorrência criada não nasce com `removedAt`', () => {
		expect('removedAt' in rentDueInMarch).toBe(false);
	});
});

describe('edição e remoção juntas', () => {
	test('editar uma recorrência removida altera o dado e não reativa', () => {
		const removed = removeRecurring(rentDueInMarch, { asOf: '2026-03-10' }).recurring;
		const renamed = editRecurring(removed, { name: 'Aluguel antigo' });

		expect(renamed.name).toBe('Aluguel antigo');
		expect(renamed.active).toBe(false);
		expect(renamed.removedAt).toBe('2026-03-10');
	});
});
