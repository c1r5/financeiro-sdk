import { expect, test } from 'bun:test';
import { createCard, registerPurchase, type Card } from '../card/card';
import { invoiceDueInMonth } from '../card/competence';
import { balanceState } from '../indicators/state';
import type { Account } from '../ledger/domain/account';
import { calculateBalances } from '../ledger/domain/calculate-balances';
import type { PlannedDebt } from '../debt/plan';
import { netWorth, netWorthChange, type NetWorthAsset } from './networth';

const createdAt = '2026-03-01T12:00:00.000Z';
const today = '2026-04-15';

const checking: Account = {
	id: 'cc',
	type: 'checking',
	name: 'Nubank',
	description: '',
	openingBalance: 1000000,
	active: true,
	createdAt
};

const savings: Account = {
	id: 'pp',
	type: 'savings',
	name: 'Reserva',
	description: '',
	openingBalance: 250000,
	active: true,
	createdAt
};

const manuals: NetWorthAsset[] = [
	{ id: 'apto', name: 'Apartamento', kind: 'property', value: 3000000, active: true },
	{ id: 'carro', name: 'Carro', kind: 'vehicle', value: 500000, active: true },
	{ id: 'velho', name: 'Terreno vendido', kind: 'property', value: 800000, active: false }
];

function cardOf(): Card {
	return createCard({
		id: 'c1',
		createdAt,
		name: 'Nubank crédito',
		limit: 1000000,
		closingDay: 20,
		dueDay: 10,
		color: '#3B82F6'
	});
}

test('a fotografia da RFC soma ledger, manuais, cartão e dívidas do plano', () => {
	const card = cardOf();
	const purchase = registerPurchase({
		id: 'gasto',
		createdAt,
		card,
		date: '2026-03-05',
		description: 'Compra',
		amount: 150000,
		category: 'leisure'
	});
	expect(purchase.invoiceReference).toBe('2026-03');
	expect(invoiceDueInMonth(card, [purchase], '2026-04', today)?.balance).toBe(150000);
	expect(invoiceDueInMonth(card, [purchase], '2026-03', today)).toBeNull();

	const snapshot = netWorth({
		accounts: [checking, savings],
		cards: [card],
		transactions: [purchase],
		manualAssets: manuals,
		today,
		debts: [{ id: 'debt_b', name: 'Cartão', balance: 400000, monthlyRateBps: 0, minimumPayment: 1000, active: true }]
	});

	expect(calculateBalances([checking, savings], [purchase], today).total).toBe(1250000);
	expect(snapshot.assets).toEqual({ ledger: 1250000, manual: 3500000, total: 4750000 });
	expect(snapshot.liabilities).toBe(550000);
	expect(snapshot.liabilityBreakdown).toEqual({ cards: 150000, debts: 400000, total: 550000 });
	expect(snapshot.net).toBe(4200000);
	expect(snapshot.breakdown).toEqual([
		{ id: 'cc', name: 'Nubank', amount: 1000000, side: 'asset', source: 'account' },
		{ id: 'pp', name: 'Reserva', amount: 250000, side: 'asset', source: 'account' },
		{ id: 'apto', name: 'Apartamento', amount: 3000000, side: 'asset', source: 'asset', kind: 'property' },
		{ id: 'carro', name: 'Carro', amount: 500000, side: 'asset', source: 'asset', kind: 'vehicle' },
		{ id: 'c1', name: 'Nubank crédito', amount: -150000, side: 'liability', source: 'card' },
		{ id: 'debt_b', name: 'Cartão', amount: -400000, side: 'liability', source: 'debt' }
	]);

	expect(netWorthChange(snapshot.net, 4000000)).toEqual({ amount: 200000, bps: 500 });
	expect(netWorthChange(snapshot.net, null)).toEqual({ amount: null, bps: null });
	expect(netWorthChange(snapshot.net, 0)).toEqual({ amount: 4200000, bps: null });
	expect(netWorthChange(-40000, -50000)).toEqual({ amount: 10000, bps: -2000 });

	const excluded = netWorth({
		accounts: [checking, savings],
		cards: [card],
		transactions: [purchase],
		manualAssets: manuals,
		today,
		debts: [{ id: 'debt_b', name: 'Cartão', balance: 400000, monthlyRateBps: 0, minimumPayment: 1000, active: true }],
		excludeCards: ['c1'],
		excludeDebts: true
	});
	expect(excluded.liabilities).toBe(0);
	expect(excluded.liabilityBreakdown).toEqual({ cards: 0, debts: 0, total: 0 });
	expect(excluded.net).toBe(4750000);

	const pendingInstallment = registerPurchase({
		id: 'future_installment',
		createdAt,
		card,
		date: '2026-04-10',
		description: 'Parcela futura',
		amount: 30000,
		category: 'leisure'
	});
	const dueLaterCard = createCard({
		id: 'card_later', createdAt, name: 'Cartão posterior', limit: 1000000,
		closingDay: 10, dueDay: 17, color: '#000000'
	});
	const dueLaterPurchase = registerPurchase({
		id: 'due_later', createdAt, card: dueLaterCard, date: '2026-03-01',
		description: 'Fatura a vencer', amount: 70000, category: 'leisure'
	});
	const outstanding = netWorth({
		accounts: [],
		cards: [card, dueLaterCard],
		transactions: [purchase, pendingInstallment, dueLaterPurchase],
		manualAssets: [],
		today
	});
	expect(outstanding.liabilityBreakdown.cards).toBe(220000);

	const hole = netWorth({
		accounts: [{ ...checking, openingBalance: 500000 }],
		cards: [card],
		transactions: [purchase],
		manualAssets: [],
		today,
		debts: [{ id: 'debt_b', name: 'Cartão', balance: 400000, monthlyRateBps: 0, minimumPayment: 1000, active: true }]
	});
	expect(hole.net).toBe(-50000);
	expect(hole.assets).toEqual({ ledger: 500000, manual: 0, total: 500000 });
	expect(hole.liabilities).toBe(550000);

	expect(balanceState(4200000, 100000)).toBe('green');
	expect(balanceState(100000, 100000)).toBe('yellow');
	expect(balanceState(0, 100000)).toBe('yellow');
	expect(balanceState(-50000, 100000)).toBe('red');
});
