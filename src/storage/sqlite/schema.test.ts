import { afterEach, describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Database } from 'bun:sqlite';
import { bunSqliteDriver } from './bun-driver';
import { openSqliteDatabase } from './index';
import { SCHEMA_VERSION } from './schema';
import { createStorage } from './storage';

const dirs: string[] = [];

function tempFile(name = 'ledger.sqlite'): string {
	const dir = mkdtempSync(join(tmpdir(), 'financeiro-sdk-'));
	dirs.push(dir);
	return join(dir, name);
}

afterEach(() => {
	for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const TABLES = [
	'accounts',
	'cards',
	'categories',
	'category_budgets',
	'closes',
	'debt_plans',
	'forecasts',
	'funds',
	'idempotency_keys',
	'networth_assets',
	'networth_snapshots',
	'recurrings',
	'reserves',
	'rollovers',
	'settings',
	'transactions'
];

function tables(file: string): string[] {
	const db = new Database(file, { readonly: true });
	try {
		return db
			.query<{ name: string }, []>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
			.all()
			.map((row) => row.name)
			.filter((name) => !name.startsWith('sqlite_'));
	} finally {
		db.close();
	}
}

function columns(file: string, table: string): string[] {
	const db = new Database(file, { readonly: true });
	try {
		return db
			.query<{ name: string }, []>(`PRAGMA table_info(${table})`)
			.all()
			.map((row) => row.name);
	} finally {
		db.close();
	}
}

function version(file: string): number {
	const db = new Database(file, { readonly: true });
	try {
		return (db.query('PRAGMA user_version').get() as { user_version: number }).user_version;
	} finally {
		db.close();
	}
}

/** Banco no formato do `financeiro-cli` v0.4.3: sem `user_version` e em português. */
function legacyDatabase(file: string): void {
	const db = new Database(file, { create: true });
	db.exec(`
		CREATE TABLE accounts (
			id TEXT PRIMARY KEY, type TEXT NOT NULL, name TEXT NOT NULL, description TEXT NOT NULL,
			opening_balance INTEGER NOT NULL, active INTEGER NOT NULL, linked_account_id TEXT,
			category TEXT, created_at TEXT NOT NULL
		);
		CREATE TABLE transactions (
			id TEXT PRIMARY KEY, date TEXT NOT NULL, description TEXT NOT NULL, type TEXT NOT NULL,
			amount INTEGER NOT NULL, category TEXT NOT NULL, account_id TEXT NOT NULL,
			destination_account_id TEXT, card_id TEXT, invoice_reference TEXT,
			installment_current INTEGER, installment_total INTEGER, installment_group_id TEXT,
			created_at TEXT NOT NULL
		);
		CREATE TABLE cards (
			id TEXT PRIMARY KEY, name TEXT NOT NULL, credit_limit INTEGER NOT NULL,
			closing_day INTEGER NOT NULL, due_day INTEGER NOT NULL, color TEXT NOT NULL,
			active INTEGER NOT NULL, created_at TEXT NOT NULL
		);
		CREATE TABLE recurrings (
			id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, type TEXT NOT NULL,
			expected_amount INTEGER NOT NULL, due_day INTEGER NOT NULL, starts_on TEXT NOT NULL,
			ends_on TEXT, account_id TEXT NOT NULL, card_id TEXT, active INTEGER NOT NULL,
			status_by_month TEXT NOT NULL, payments_by_month TEXT NOT NULL, created_at TEXT NOT NULL
		);
		CREATE TABLE forecasts (
			id TEXT PRIMARY KEY, name TEXT NOT NULL, amount INTEGER NOT NULL, type TEXT NOT NULL,
			frequency TEXT NOT NULL, weekdays TEXT, ends_on TEXT, status_by_day TEXT NOT NULL,
			payments_by_day TEXT NOT NULL, amounts_by_day TEXT NOT NULL, excluded_dates TEXT NOT NULL,
			date TEXT NOT NULL, category TEXT NOT NULL, account_id TEXT NOT NULL
		);
		CREATE TABLE idempotency_keys (key TEXT PRIMARY KEY, command TEXT NOT NULL, result TEXT NOT NULL);
		CREATE TABLE category_budgets (
			category TEXT PRIMARY KEY, amount INTEGER NOT NULL CHECK (amount >= 0), updated_at TEXT NOT NULL
		);
		CREATE TABLE settings (
			id INTEGER PRIMARY KEY CHECK (id = 1), currency TEXT NOT NULL, general INTEGER NOT NULL,
			debts INTEGER NOT NULL, reserve INTEGER NOT NULL, safety_margin INTEGER NOT NULL
		);
	`);

	db.run(
		`INSERT INTO accounts VALUES ('acc_1', 'checking', 'Cash', '', 0, 1, NULL, NULL, '2026-01-01T00:00:00.000Z')`
	);
	db.run(
		`INSERT INTO transactions VALUES ('txn_1', '2026-11-05', 'Ótica', 'expense', 900, 'divida', 'acc_1', NULL, NULL, NULL, NULL, NULL, NULL, '2026-11-05T00:00:00.000Z')`
	);
	db.run(
		`INSERT INTO transactions VALUES ('txn_2', '2026-11-06', 'Mercado', 'expense', 5000, 'mercado', 'acc_1', NULL, NULL, NULL, NULL, NULL, NULL, '2026-11-06T00:00:00.000Z')`
	);
	db.run(
		`INSERT INTO transactions VALUES ('txn_3', '2026-11-07', 'Fundo', 'expense', 1000, 'investimento', 'acc_1', NULL, NULL, NULL, NULL, NULL, NULL, '2026-11-07T00:00:00.000Z')`
	);
	db.run(
		`INSERT INTO recurrings VALUES ('rec_1', 'Ótica', 'divida', 'expense', 900, 5, '2026-09-05', NULL, 'acc_1', NULL, 1, '{"2026-11":"paga","2026-12":"prevista"}', '{"2026-11":"txn_1"}', '2026-09-05T00:00:00.000Z')`
	);
	db.run(
		`INSERT INTO recurrings VALUES ('rec_2', 'Luz', 'contas', 'expense', 1500, 10, '2026-09-10', NULL, 'acc_1', NULL, 1, '{"2026-12":"expected"}', '{}', '2026-09-10T00:00:00.000Z')`
	);
	db.run(
		`INSERT INTO forecasts VALUES ('fc_1', 'Havan', 11999, 'expense', 'monthly', NULL, NULL, '{"2027-01-10":"paga"}', '{}', '{}', '[]', '2027-01-10', 'outros', 'acc_1')`
	);
	db.run(`INSERT INTO category_budgets VALUES ('farmacia', 20000, '2026-11-01T00:00:00.000Z')`);
	db.close();
}

describe('esquema', () => {
	test('arquivo vazio sobe para a versão atual e cria todas as tabelas', async () => {
		const file = tempFile();
		const db = await openSqliteDatabase({ file });
		const columnsOf = (table: string) => db.all<{ name: string }>(`PRAGMA table_info(${table})`).map((row) => row.name);

		expect(db.userVersion()).toBe(SCHEMA_VERSION);
		expect(SCHEMA_VERSION).toBe(9);
		expect(tables(file)).toEqual([...TABLES].sort());

		expect(columnsOf('settings')).toEqual([
			'id',
			'currency',
			'general',
			'debts',
			'reserve',
			'safety_margin',
			'installments'
		]);
		expect(columnsOf('recurrings')).toContain('paid_on_by_month');
		expect(columnsOf('recurrings')).toContain('paid_amount_by_month');
		expect(columnsOf('recurrings')).toContain('removed_at');
		expect(columnsOf('forecasts')).toContain('paid_on_by_day');
		expect(columnsOf('forecasts')).toContain('paid_amount_by_day');
		expect(columnsOf('rollovers')).toContain('reserve_account_id');
		expect(columnsOf('rollovers')).toContain('sweeps');
		expect(columnsOf('funds')).toEqual([
			'id',
			'name',
			'category',
			'target',
			'due',
			'start',
			'account_id',
			'active',
			'created_at',
			'updated_at',
			'movements'
		]);
		expect(columnsOf('debt_plans')).toEqual([
			'id', 'name', 'balance', 'monthly_rate_bps', 'minimum_payment', 'active', 'due_day', 'recurring_id'
		]);
		expect(columnsOf('networth_assets')).toEqual(['id', 'name', 'kind', 'value', 'active', 'acquired_on', 'note']);
		expect(columnsOf('networth_snapshots')).toEqual([
			'month', 'as_of', 'ledger_assets', 'manual_assets', 'card_liabilities', 'debt_liabilities', 'net', 'breakdown', 'created_at'
		]);
		expect(columnsOf('closes')).toEqual([
			'month', 'cycle_start', 'cycle_end', 'basis', 'status', 'planned', 'actual', 'variance',
			'variance_bps', 'categories', 'subtotals', 'note', 'open_commitments', 'warnings',
			'closed_at', 'transactions', 'commitments'
		]);
		expect(columnsOf('reserves')).toEqual(['position', 'target_months', 'target_date', 'monthly_contribution', 'updated_at']);
		db.close();

		expect(version(file)).toBe(9);
	});

	test('schema v7 migra ativos e cria snapshots sem apagar ativos anteriores', async () => {
		const file = tempFile();
		const initial = await openSqliteDatabase({ file });
		initial.run("INSERT INTO networth_assets (id, name, kind, value, active) VALUES ('asset_old', 'Casa', 'property', 3500000, 1)");
		initial.close();

		const legacy = new Database(file);
		legacy.exec(`
			DROP TABLE networth_snapshots;
			DROP TABLE networth_assets;
			CREATE TABLE networth_assets (
				id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL,
				value INTEGER NOT NULL, active INTEGER NOT NULL
			);
			INSERT INTO networth_assets VALUES ('asset_old', 'Casa', 'property', 3500000, 1);
			PRAGMA user_version = 7;
		`);
		legacy.close();
		const upgraded = await openSqliteDatabase({ file });
		expect(upgraded.userVersion()).toBe(9);
		expect(upgraded.all('SELECT id, name, kind, value, active, acquired_on, note FROM networth_assets')).toEqual([
			{ id: 'asset_old', name: 'Casa', kind: 'property', value: 3500000, active: 1, acquired_on: null, note: null }
		]);
		expect(tables(file)).toContain('networth_snapshots');
		upgraded.close();
	});

	test('schema v8 migra fechamentos legados e adiciona as colunas novas', async () => {
		const file = tempFile();
		const initial = await openSqliteDatabase({ file });
		initial.close();
		const legacy = new Database(file);
		legacy.exec(`
			DROP TABLE closes;
			CREATE TABLE closes (
				month TEXT PRIMARY KEY, cycle_start TEXT NOT NULL, cycle_end TEXT NOT NULL,
				basis TEXT NOT NULL, planned INTEGER NOT NULL, actual INTEGER NOT NULL,
				variance INTEGER NOT NULL, variance_bps INTEGER, categories TEXT NOT NULL,
				open_commitments INTEGER NOT NULL, warnings TEXT NOT NULL, closed_at TEXT
			);
			INSERT INTO closes VALUES (
				'2026-11', '2026-11-01', '2026-11-30', 'cash', 110000, 120000, -10000, -909,
				'[{"category":"groceries","planned":60000,"actual":70000,"variance":-10000}]',
				0, '[]', '2026-12-01T10:00:00.000Z'
			);
			PRAGMA user_version = 8;
		`);
		legacy.close();
		const upgraded = await openSqliteDatabase({ file });
		expect(upgraded.userVersion()).toBe(SCHEMA_VERSION);
		expect(columns(file, 'closes')).toEqual(expect.arrayContaining([
			'month', 'cycle_start', 'cycle_end', 'basis', 'status', 'planned', 'actual', 'variance',
			'variance_bps', 'categories', 'subtotals', 'note', 'open_commitments', 'warnings',
			'closed_at', 'transactions', 'commitments'
		]));
		expect(upgraded.all('SELECT status, subtotals, note, transactions FROM closes')).toEqual([
			{ status: 'closed', subtotals: '{}', note: null, transactions: null }
		]);
		upgraded.close();
	});

	test('schema v6 adiciona os campos novos da meta sem perder meses', async () => {
		const file = tempFile();
		const initial = await openSqliteDatabase({ file });
		initial.close();
		const legacy = new Database(file);
		legacy.exec(`
			DROP TABLE reserves;
			CREATE TABLE reserves (position INTEGER PRIMARY KEY, target_months INTEGER NOT NULL);
			INSERT INTO reserves VALUES (0, 6);
			PRAGMA user_version = 6;
		`);
		legacy.close();

		const upgraded = await openSqliteDatabase({ file });
		expect(upgraded.userVersion()).toBe(9);
		expect(columns(file, 'reserves')).toEqual(['position', 'target_months', 'target_date', 'monthly_contribution', 'updated_at']);
		expect(upgraded.all('SELECT target_months, target_date, monthly_contribution, updated_at FROM reserves')).toEqual([
			{ target_months: 6, target_date: null, monthly_contribution: 0, updated_at: '' }
		]);
		upgraded.close();
	});

	test('reabrir não duplica nem apaga dado', async () => {
		const file = tempFile();
		const first = await openSqliteDatabase({ file });
		first.run(
			`INSERT INTO accounts VALUES ('acc_1', 'checking', 'Cash', '', 0, 1, NULL, NULL, '2026-01-01T00:00:00.000Z')`
		);
		first.close();

		const second = await openSqliteDatabase({ file });
		expect(second.all('SELECT id FROM accounts')).toEqual([{ id: 'acc_1' }]);
		expect(second.userVersion()).toBe(SCHEMA_VERSION);
		second.close();
		expect(tables(file)).toEqual([...TABLES].sort());
	});

	test('banco do CLI sobe sem perder linha e com os valores em inglês', async () => {
		const file = tempFile();
		legacyDatabase(file);
		expect(version(file)).toBe(0);

		const db = await openSqliteDatabase({ file });
		expect(db.userVersion()).toBe(9);

		expect(db.all<{ category: string }>('SELECT category FROM transactions ORDER BY id')).toEqual([
			{ category: 'debt' },
			{ category: 'groceries' },
			{ category: 'investment' }
		]);
		expect(db.all<{ category: string }>('SELECT category FROM recurrings ORDER BY id')).toEqual([
			{ category: 'debt' },
			{ category: 'utilities' }
		]);
		expect(db.all<{ category: string }>('SELECT category FROM forecasts')).toEqual([{ category: 'other' }]);
		expect(db.all<{ category: string }>('SELECT category FROM category_budgets')).toEqual([
			{ category: 'pharmacy' }
		]);
		expect(
			db.all<{ status_by_month: string }>('SELECT status_by_month FROM recurrings ORDER BY id')
		).toEqual([
			{ status_by_month: '{"2026-11":"paid","2026-12":"scheduled"}' },
			{ status_by_month: '{"2026-12":"scheduled"}' }
		]);
		expect(db.all<{ status_by_day: string }>('SELECT status_by_day FROM forecasts')[0]?.status_by_day).toBe(
			'{"2027-01-10":"paid"}'
		);
		expect(db.all('SELECT id FROM accounts')).toEqual([{ id: 'acc_1' }]);
		db.close();

		expect(columns(file, 'recurrings')).toContain('paid_on_by_month');
		expect(columns(file, 'categories')).toEqual(['value', 'label', 'flow', 'group', 'builtin', 'created_at']);
	});

	test('pagamento legado sem data real devolve mapa vazio e não inventa data', async () => {
		const file = tempFile();
		legacyDatabase(file);
		const db = await openSqliteDatabase({ file });
		const storage = createStorage(db);

		const recurrings = await storage.recurrings.list();
		const recurring = recurrings.find((row) => row.id === 'rec_1');
		expect(recurring?.statusByMonth?.['2026-11']).toBe('paid');
		expect(recurring?.paidOnByMonth).toEqual({});

		const forecasts = await storage.forecasts.list();
		expect(forecasts[0]?.statusByDay?.['2027-01-10']).toBe('paid');
		expect(forecasts[0]?.paidOnByDay).toEqual({});

		await storage.close();
	});

	test('o passo 3 semeia as 20 embutidas sem duplicar ao reabrir', async () => {
		const file = tempFile();
		const first = await openSqliteDatabase({ file });
		const seeded = first.all<{ value: string; label: unknown; builtin: number }>(
			'SELECT value, label, builtin FROM categories ORDER BY rowid'
		);
		expect(seeded.map((row) => row.value)).toEqual([
			'salary',
			'freelance',
			'earnings',
			'food',
			'groceries',
			'pharmacy',
			'health',
			'transport',
			'housing',
			'utilities',
			'subscriptions',
			'leisure',
			'education',
			'investment',
			'savings',
			'debt',
			'taxes',
			'other',
			'transfer',
			'credit-card'
		]);
		expect(seeded.every((row) => row.builtin === 1 && row.label === null)).toBe(true);
		first.close();

		const second = await openSqliteDatabase({ file });
		expect(second.all('SELECT value FROM categories')).toHaveLength(20);
		second.close();
	});

	test('a v2 com categoria personalizada sobe para a v3 sem perder a linha', async () => {
		const file = tempFile();
		const db = new Database(file, { create: true });
		db.exec(`
			CREATE TABLE settings (id INTEGER PRIMARY KEY CHECK (id = 1), currency TEXT NOT NULL, general INTEGER NOT NULL, debts INTEGER NOT NULL, reserve INTEGER NOT NULL, safety_margin INTEGER NOT NULL, installments TEXT NOT NULL DEFAULT 'block');
			CREATE TABLE transactions (id TEXT PRIMARY KEY, category TEXT NOT NULL);
			CREATE TABLE recurrings (
				id TEXT PRIMARY KEY, category TEXT NOT NULL, removed_at TEXT, status_by_month TEXT NOT NULL,
				paid_on_by_month TEXT NOT NULL DEFAULT '{}', paid_amount_by_month TEXT NOT NULL DEFAULT '{}'
			);
			CREATE TABLE forecasts (
				id TEXT PRIMARY KEY, category TEXT NOT NULL, status_by_day TEXT NOT NULL,
				paid_on_by_day TEXT NOT NULL DEFAULT '{}', paid_amount_by_day TEXT NOT NULL DEFAULT '{}'
			);
			CREATE TABLE category_budgets (category TEXT PRIMARY KEY);
			CREATE TABLE funds (category TEXT NOT NULL);
			CREATE TABLE rollovers (category TEXT PRIMARY KEY);
			CREATE TABLE categories (value TEXT PRIMARY KEY, flow TEXT NOT NULL, "group" TEXT, builtin INTEGER NOT NULL);
			INSERT INTO categories VALUES ('gifts', '["expense"]', NULL, 0);
			PRAGMA user_version = 2;
		`);
		db.close();

		const opened = await openSqliteDatabase({ file });
		const rows = opened.all<{ value: string; label: unknown; builtin: number }>(
			'SELECT value, label, builtin FROM categories ORDER BY rowid'
		);
		expect(rows.some((row) => row.value === 'gifts' && row.builtin === 0)).toBe(true);
		expect(rows).toHaveLength(21);
		opened.close();
	});

	test('abertura somente leitura não migra nem altera o arquivo antigo', async () => {
		const file = tempFile();
		legacyDatabase(file);
		const before = readFileSync(file);
		const mtime = statSync(file).mtimeMs;
		const seen: string[] = [];

		await expect(
			openSqliteDatabase({
				file,
				readOnly: true,
				onBeforeMigrate: (path) => {
					seen.push(path);
				}
			})
		).rejects.toThrow('storage_schema_older');

		expect(readFileSync(file).equals(before)).toBe(true);
		expect(statSync(file).mtimeMs).toBe(mtime);
		expect(version(file)).toBe(0);
		expect(seen).toEqual([]);
	});

	test('abertura somente leitura lê banco atual e recusa escrita sem alterar o arquivo', async () => {
		const file = tempFile();
		const writer = await openSqliteDatabase({ file });
		writer.run(
			`INSERT INTO accounts VALUES ('acc_1', 'checking', 'Cash', '', 0, 1, NULL, NULL, '2026-01-01T00:00:00.000Z')`
		);
		writer.close();
		const before = readFileSync(file);
		const mtime = statSync(file).mtimeMs;

		const reader = await openSqliteDatabase({ file, readOnly: true });
		expect(reader.all('SELECT id FROM accounts')).toEqual([{ id: 'acc_1' }]);
		expect(() =>
			reader.run(
				`INSERT INTO accounts VALUES ('acc_2', 'savings', 'Reserva', '', 0, 1, NULL, NULL, '2026-01-01T00:00:00.000Z')`
			)
		).toThrow();
		reader.close();

		expect(readFileSync(file).equals(before)).toBe(true);
		expect(statSync(file).mtimeMs).toBe(mtime);
	});

	test('banco mais novo que o build falha com código estável', async () => {
		const file = tempFile();
		const db = new Database(file, { create: true });
		db.exec('PRAGMA user_version = 99');
		db.close();

		await expect(openSqliteDatabase({ file })).rejects.toThrow('storage_schema_newer');
	});

	test('migração do cliente abaixo do SDK falha em vez de rodar em silêncio', async () => {
		const file = tempFile();
		await expect(
			openSqliteDatabase({
				file,
				migrations: [{ version: 4, statements: ['CREATE TABLE wrong (id TEXT)'] }]
			})
		).rejects.toThrow('storage_migration_below_sdk');
	});

	test('onBeforeMigrate recebe o caminho antes de abrir', async () => {
		const file = tempFile();
		const seen: string[] = [];
		const db = await openSqliteDatabase({
			file,
			onBeforeMigrate: (path) => {
				seen.push(path);
			}
		});
		db.close();
		expect(seen).toEqual([file]);
	});

	test('v5 real adiciona metadados às dívidas sem perder os dados existentes', async () => {
		const file = tempFile();
		const initial = await openSqliteDatabase({ file });
		initial.close();

		const db = new Database(file);
		db.exec(`
			DROP TABLE debt_plans;
			CREATE TABLE debt_plans (
				id TEXT PRIMARY KEY,
				name TEXT NOT NULL,
				balance INTEGER NOT NULL,
				monthly_rate_bps INTEGER NOT NULL,
				minimum_payment INTEGER NOT NULL
			);
			INSERT INTO debt_plans VALUES ('debt_old', 'Legada', 1000, 250, 100);
			PRAGMA user_version = 5;
		`);
		db.close();

		const upgraded = await openSqliteDatabase({ file });
		expect(upgraded.userVersion()).toBe(9);
		expect(columns(file, 'debt_plans')).toEqual([
			'id', 'name', 'balance', 'monthly_rate_bps', 'minimum_payment', 'active', 'due_day', 'recurring_id'
		]);
		expect(upgraded.all('SELECT id, name, balance, monthly_rate_bps, minimum_payment, active, due_day, recurring_id FROM debt_plans')).toEqual([
			{ id: 'debt_old', name: 'Legada', balance: 1000, monthly_rate_bps: 250, minimum_payment: 100, active: 1, due_day: null, recurring_id: null }
		]);
		upgraded.close();
	});

	test('funds de um banco existente recebem os campos novos sem perder os movimentos', async () => {
		const file = tempFile();
		const db = await openSqliteDatabase({ file });
		db.exec(`
			INSERT INTO funds (id, name, category, target, due, start, movements)
			VALUES ('fund_old', 'IPVA antigo', 'taxes', 180000, '2027-01-10', '2026-12-05', '[{"date":"2026-12-05","amount":90000,"kind":"deposit"}]');
			PRAGMA user_version = 5;
		`);
		db.close();
		const upgraded = await openSqliteDatabase({ file });
		expect(upgraded.userVersion()).toBe(9);
		expect(upgraded.all('SELECT id, account_id, active, movements FROM funds')).toEqual([
			{ id: 'fund_old', account_id: null, active: 1, movements: '[{"date":"2026-12-05","amount":90000,"kind":"deposit"}]' }
		]);
		upgraded.close();
	});

	test('banco criado na versão 1 recebe installments e normaliza na versão 2', async () => {
		const file = tempFile();
		const db = new Database(file, { create: true });
		db.exec(`
			CREATE TABLE settings (
				id INTEGER PRIMARY KEY CHECK (id = 1), currency TEXT NOT NULL, general INTEGER NOT NULL,
				debts INTEGER NOT NULL, reserve INTEGER NOT NULL, safety_margin INTEGER NOT NULL
			);
			INSERT INTO settings VALUES (1, 'BRL', 70, 20, 10, 10000);
			CREATE TABLE accounts (id TEXT PRIMARY KEY);
			CREATE TABLE transactions (id TEXT PRIMARY KEY, category TEXT NOT NULL);
			CREATE TABLE cards (id TEXT PRIMARY KEY);
			CREATE TABLE recurrings (
				id TEXT PRIMARY KEY, category TEXT NOT NULL, removed_at TEXT,
				status_by_month TEXT NOT NULL, paid_on_by_month TEXT NOT NULL DEFAULT '{}',
				paid_amount_by_month TEXT NOT NULL DEFAULT '{}'
			);
			CREATE TABLE forecasts (
				id TEXT PRIMARY KEY, category TEXT NOT NULL, paid_on_by_day TEXT NOT NULL DEFAULT '{}',
				paid_amount_by_day TEXT NOT NULL DEFAULT '{}', status_by_day TEXT NOT NULL
			);
			CREATE TABLE idempotency_keys (key TEXT PRIMARY KEY);
			CREATE TABLE category_budgets (category TEXT PRIMARY KEY, amount INTEGER NOT NULL, updated_at TEXT NOT NULL);
			CREATE TABLE funds (id TEXT PRIMARY KEY, category TEXT NOT NULL);
			CREATE TABLE rollovers (category TEXT PRIMARY KEY);
			CREATE TABLE categories (value TEXT PRIMARY KEY);
			PRAGMA user_version = 1;
		`);
		db.close();

		const opened = await openSqliteDatabase({ file });
		expect(opened.userVersion()).toBe(9);
		expect(opened.all<{ installments: string }>('SELECT installments FROM settings')).toEqual([
			{ installments: 'block' }
		]);
		expect(opened.all<{ value: string }>('SELECT value FROM categories ORDER BY rowid')).toHaveLength(20);
		opened.close();
	});

	test('migração do cliente roda depois da escada e grava a própria versão', async () => {
		const file = tempFile();
		const db = await openSqliteDatabase({
			file,
			migrations: [{ version: 10, statements: ['CREATE TABLE client_table (id TEXT PRIMARY KEY)'] }]
		});
		expect(db.userVersion()).toBe(10);
		db.close();
		expect(tables(file)).toContain('client_table');
	});

	test('migração do cliente não roda duas vezes', async () => {
		const file = tempFile();
		const migrations = [{ version: 10, statements: ['CREATE TABLE client_only (id TEXT PRIMARY KEY)'] }];
		const first = await openSqliteDatabase({ file, migrations });
		first.close();

		const second = await openSqliteDatabase({ file, migrations });
		expect(second.userVersion()).toBe(10);
		second.close();
		expect(tables(file)).toContain('client_only');
	});
});

test('o driver padrão abre e fecha o arquivo', async () => {
	const file = tempFile();
	const db = bunSqliteDriver(file);
	expect(db.userVersion()).toBe(0);
	db.exec('CREATE TABLE probe (id TEXT PRIMARY KEY)');
	db.run('INSERT INTO probe VALUES (?)', ['a']);
	expect(db.all('SELECT id FROM probe')).toEqual([{ id: 'a' }]);
	db.close();
	expect(tables(file)).toContain('probe');
});
