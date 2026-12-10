import { expect, test } from 'bun:test';
import type { Account } from '../ledger/domain/account';
import { abrirConta, poupancaDoProposito, poupancasVinculadas } from './account';

test('a abertura grava saldo zero e o lançamento correspondente', () => {
	const checking: Account = {
		id: 'cc',
		type: 'checking',
		name: 'Nubank',
		description: '',
		openingBalance: 0,
		active: true,
		createdAt: '2026-01-01T00:00:00.000Z'
	};
	const reserve: Account = {
		id: 'pp',
		type: 'savings',
		name: 'Reserva',
		description: '',
		openingBalance: 0,
		active: true,
		linkedAccountId: 'cc',
		category: 'reserve',
		createdAt: '2026-01-01T00:00:00.000Z'
	};
	const inactive: Account = { ...reserve, id: 'off', active: false, category: 'goal' };
	expect(poupancasVinculadas([checking, reserve, inactive], 'cc').map((c) => c.id)).toEqual(['pp']);
	expect(poupancaDoProposito([checking, reserve], 'cc', 'reserve')?.id).toBe('pp');
	expect(poupancaDoProposito([checking, reserve], 'cc', 'goal')).toBeUndefined();

	const withoutSource = abrirConta({
		id: 'nova',
		entryId: 'lanc',
		createdAt: '2026-11-19T12:00:00.000Z',
		today: '2026-11-19',
		type: 'checking',
		name: 'Itaú',
		description: '',
		openingBalance: 5000
	});
	expect(withoutSource.account.openingBalance).toBe(0);
	expect(withoutSource.entry).toMatchObject({
		id: 'lanc',
		type: 'income',
		amount: 5000,
		date: '2026-11-19',
		accountId: 'nova',
		category: 'other'
	});

	const linked = abrirConta({
		id: 'p2',
		entryId: 'dep',
		createdAt: '2026-11-19T12:00:00.000Z',
		today: '2026-11-19',
		type: 'savings',
		name: 'Viagem',
		description: '',
		openingBalance: 2000,
		linkedAccountId: 'cc',
		category: 'goal'
	});
	expect(linked.entry).toMatchObject({
		type: 'transfer',
		amount: 2000,
		accountId: 'cc',
		destinationAccountId: 'p2',
		category: 'investment'
	});

	const zeroed = abrirConta({
		id: 'z',
		createdAt: '2026-11-19T12:00:00.000Z',
		today: '2026-11-19',
		type: 'checking',
		name: 'Vazia',
		description: '',
		openingBalance: 0
	});
	expect(zeroed.entry).toBeUndefined();
});
