import { describe, expect, test } from 'bun:test';
import type {
	Collection,
	IdempotencyStore,
	KeyedCollection,
	ListStore,
	SchemaMigration,
	SingletonStore,
	Storage,
	StorageStrategy
} from './ports';
import type { Settings } from '../settings/settings';
import type { Account } from '../ledger/domain/account';
import type { Card } from '../card/card';
import type { Recurring } from '../recurring/recurring';
import type { Forecast } from '../forecast/forecast';
import type { CategoryBudget } from '../budget/consumption';
import type { Fund } from '../fund/fund';
import type { PlannedDebt } from '../debt/plan';
import type { Category } from '../categories/catalog';
import type { CloseRecord, NetWorthAsset, NetWorthSnapshot, ReserveTarget, StoredRollover } from '../document/schema';

/** Storage em memória: um agregado por campo, sem I/O e sem relógio. */
function memoryStorage(): Storage {
	const settings: { value: Settings | null } = { value: null };
	const accounts: Account[] = [];
	const ledger = {
		listAccounts: async () => [...accounts],
		saveAccount: async (account: Account) => {
			const index = accounts.findIndex((row) => row.id === account.id);
			if (index >= 0) accounts[index] = account;
			else accounts.push(account);
		},
		deleteAccount: async (id: string) => {
			const index = accounts.findIndex((row) => row.id === id);
			if (index >= 0) accounts.splice(index, 1);
		},
		listTransactions: async () => [],
		insertTransaction: async () => {},
		deleteTransaction: async () => {}
	};
	const collection = <T extends { id: string }>(rows: T[]): Collection<T> => ({
		list: async () => [...rows],
		find: async (id) => rows.find((row) => row.id === id) ?? null,
		save: async (item) => {
			const index = rows.findIndex((row) => row.id === item.id);
			if (index >= 0) rows[index] = item;
			else rows.push(item);
		},
		remove: async (id) => {
			const index = rows.findIndex((row) => row.id === id);
			if (index >= 0) rows.splice(index, 1);
		}
	});
	const keyed = <T>(rows: T[], keyOf: (row: T) => string): KeyedCollection<T> => ({
		list: async () => [...rows],
		find: async (key) => rows.find((row) => keyOf(row) === key) ?? null,
		save: async (item) => {
			const index = rows.findIndex((row) => keyOf(row) === keyOf(item));
			if (index >= 0) rows[index] = item;
			else rows.push(item);
		},
		remove: async (key) => {
			const index = rows.findIndex((row) => keyOf(row) === key);
			if (index >= 0) rows.splice(index, 1);
		}
	});
	const list = <T>(rows: T[]): ListStore<T> => ({
		read: async () => [...rows],
		save: async (values) => {
			rows.splice(0, rows.length, ...values);
		}
	});

	const storage: Storage = {
		ledger,
		settings: {
			read: async () => settings.value,
			save: async (value) => {
				settings.value = value;
			}
		},
		cards: collection<Card>([]),
		recurrings: collection<Recurring>([]),
		forecasts: collection<Forecast>([]),
		budgets: keyed<CategoryBudget>([], (row) => row.category),
		funds: collection<Fund>([]),
		reserves: list<ReserveTarget>([]),
		networth: collection<NetWorthAsset>([]),
		networthSnapshots: keyed<NetWorthSnapshot>([], (row) => row.month),
		closes: keyed<CloseRecord>([], (row) => row.month),
		rollovers: keyed<StoredRollover>([], (row) => row.category),
		debtPlans: collection<PlannedDebt>([]),
		categories: list<Category>([]),
		idempotency: memoryIdempotency(),
		transaction: async (work) => work(storage),
		close: async () => {}
	};
	return storage;
}

function memoryIdempotency(): IdempotencyStore {
	const rows = new Map<string, { command: string; result: string }>();
	return {
		find: async (key) => rows.get(key) ?? null,
		save: async (key, record) => {
			rows.set(key, record);
		}
	};
}

const strategy: StorageStrategy<{ file: string }> = {
	name: 'memory',
	open: async () => memoryStorage()
};

const account: Account = {
	id: 'acc_1',
	type: 'checking',
	name: 'Cash',
	description: '',
	openingBalance: 10000,
	active: true,
	createdAt: '2026-01-01T00:00:00.000Z'
};

test('a estratégia abre o storage e cada agregado faz ida e volta', async () => {
	const storage = await strategy.open({ file: ':memory:' });
	expect(strategy.name).toBe('memory');

	expect(await storage.settings.read()).toBeNull();
	await storage.settings.save({
		currency: 'BRL',
		split: { general: 70, debts: 20, reserve: 10 },
		safetyMargin: 10000,
		installments: 'block'
	});
	expect((await storage.settings.read())?.split.reserve).toBe(10);

	expect(await storage.ledger.listAccounts()).toEqual([]);
	await storage.ledger.saveAccount(account);
	expect(await storage.ledger.listAccounts()).toEqual([account]);
	expect(await storage.cards.find(account.id)).toBeNull();

	await storage.ledger.saveAccount({ ...account, name: 'Cash 2' });
	expect((await storage.ledger.listAccounts())[0]?.name).toBe('Cash 2');

	await storage.budgets.save({ category: 'food', ceiling: 50000 });
	expect((await storage.budgets.find('food'))?.ceiling).toBe(50000);
	await storage.budgets.remove('food');
	expect(await storage.budgets.list()).toEqual([]);

	await storage.categories.save([{ value: 'food', flow: ['expense'], builtin: true }]);
	expect(await storage.categories.read()).toEqual([{ value: 'food', flow: ['expense'], builtin: true }]);

	expect(await storage.idempotency.find('k1')).toBeNull();
	await storage.idempotency.save('k1', { command: 'post', result: '{"id":"tx_1"}' });
	expect(await storage.idempotency.find('k1')).toEqual({ command: 'post', result: '{"id":"tx_1"}' });

	await storage.close();
});

test('a transação devolve o resultado do trabalho e aceita chamada aninhada', async () => {
	const storage = await strategy.open({ file: ':memory:' });
	const result = await storage.transaction(async (inner) => {
		expect(inner).toBe(storage);
		await inner.ledger.saveAccount(account);
		return await inner.transaction(async (nested) => {
			expect(nested).toBe(storage);
			return 42;
		});
	});
	expect(result).toBe(42);
	expect(await storage.ledger.listAccounts()).toHaveLength(1);
});

test('a migração do cliente declara a versão e os comandos', () => {
	const migration: SchemaMigration = {
		version: 2,
		statements: ['ALTER TABLE settings ADD COLUMN installments TEXT NOT NULL DEFAULT \'block\'']
	};
	expect(migration.version).toBe(2);
	expect(migration.statements).toHaveLength(1);
});
