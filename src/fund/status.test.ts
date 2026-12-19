import { expect, test } from 'bun:test';
import { fundAccrue, fundStatus, type Fund } from './fund';

const ipva: Fund = {
	id: 'fnd_1',
	name: 'IPVA 2027',
	category: 'taxes',
	target: 180000,
	due: '2027-01-10',
	start: '2026-12-05',
	accountId: 'acc_1',
	active: true,
	createdAt: '2026-12-05T12:00:00.000Z',
	updatedAt: '2026-12-05T12:00:00.000Z',
	movements: []
};

test('fundStatus reproduces the IPVA accrual, same-month contribution and overspent state', () => {
	expect(fundStatus(ipva, '2026-12-05')).toEqual({
		funded: 0,
		spent: 0,
		balance: 0,
		remaining: 180000,
		monthsLeft: 2,
		monthlyNeeded: 90000,
		progressBps: 0,
		status: 'funding',
		warnings: []
	});
	const december = {
		...ipva,
		movements: [{ id: 'mov_1', date: '2026-12-05', amount: 90000, kind: 'accrue' as const }]
	};
	expect(fundStatus(december, '2026-12-05')).toMatchObject({
		funded: 90000,
		spent: 0,
		balance: 90000,
		remaining: 90000,
		monthsLeft: 1,
		monthlyNeeded: 90000,
		progressBps: 5000,
		status: 'funding'
	});
	const overspent = {
		...december,
		movements: [
			...december.movements,
			{ id: 'mov_2', date: '2027-01-10', amount: 195000, kind: 'spend' as const }
		]
	};
	expect(fundStatus(overspent, '2027-01-10')).toMatchObject({
		funded: 90000,
		spent: 195000,
		balance: -105000,
		remaining: 285000,
		status: 'overspent',
		warnings: ['fund_overspent']
	});
});

test('fundAccrue appends an identified monthly contribution without mutating the original fund', () => {
	const appended = fundAccrue(ipva, 90000, '2026-12-05', 'move_accrue', 'Dezembro');
	expect(appended.movement).toEqual({ id: 'move_accrue', date: '2026-12-05', amount: 90000, kind: 'accrue', note: 'Dezembro' });
	expect(appended.fund.movements).toEqual([appended.movement]);
	expect(ipva.movements).toEqual([]);
	expect(fundStatus(appended.fund, '2026-12-05').monthlyNeeded).toBe(90000);
});

test('fundStatus marks overdue funds and ignores future movements', () => {
	const status = fundStatus(
		{
			...ipva,
			movements: [{ id: 'future', date: '2027-02-02', amount: 180000, kind: 'accrue' }]
		},
		'2027-02-01'
	);
	expect(status).toMatchObject({
		funded: 0,
		balance: 0,
		remaining: 180000,
		monthsLeft: 1,
		monthlyNeeded: 180000,
		status: 'overdue'
	});
});
