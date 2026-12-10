#!/usr/bin/env bun
/**
 * Captura o oráculo do ciclo a partir do CLI. Semeia um banco SQLite por
 * cenário usando os próprios comandos do CLI, guarda a saída de
 * `division daily`, `division show` e `overview` e o dump das tabelas que o
 * ciclo lê, em `src/__fixtures__/cycle/`.
 *
 * Uso: bun scripts/capture-cycle.ts [caminho do financeiro-cli]
 */
import { Database } from 'bun:sqlite';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '..');
const CLI_ROOT = resolve(process.argv[2] ?? join(ROOT, '..', '..', '..', 'financeiro-cli'));
const CLI = join(CLI_ROOT, 'src', 'main.ts');
const OUT = join(ROOT, 'src', '__fixtures__', 'cycle');

async function cli(file: string, args: string[]): Promise<string> {
	const proc = Bun.spawn([process.execPath, CLI, '--file', file, ...args], {
		stdout: 'pipe',
		stderr: 'pipe'
	});
	const [stdout, stderr] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text()
	]);
	const code = await proc.exited;
	if (code !== 0) {
		throw new Error(`cli ${args.join(' ')} falhou (${code}): ${stderr.trim()}`);
	}
	return stdout.trimEnd();
}

async function idOf(file: string, args: string[]): Promise<string> {
	return (await cli(file, args)).split('\n').at(-1) ?? '';
}

interface Query {
	month: string;
	date: string;
	flags?: string[];
}

interface Scenario {
	name: string;
	seed: string[][];
	queries: Query[];
}

const SALARY = '1000000';

function accountOpen(): string[] {
	return ['account', 'open', '--type', 'checking', '--name', 'Cash', '--balance', '0'];
}

function salaryPost(date: string, amount: string, description: string): string[] {
	return [
		'post',
		'--type',
		'income',
		'--amount',
		amount,
		'--date',
		date,
		'--description',
		description,
		'--category',
		'salario'
	];
}

function salaryRecurring(day: string, start: string, amount = SALARY): string[] {
	return [
		'recurring',
		'add',
		'--type',
		'income',
		'--name',
		'Salary',
		'--amount',
		amount,
		'--day',
		day,
		'--start',
		start,
		'--category',
		'salario'
	];
}

function rent(day: string, start: string): string[] {
	return [
		'recurring',
		'add',
		'--type',
		'expense',
		'--name',
		'Rent',
		'--amount',
		'200000',
		'--day',
		day,
		'--start',
		start,
		'--category',
		'moradia'
	];
}

function cardOpen(): string[] {
	return [
		'card',
		'open',
		'--name',
		'Visa',
		'--limit',
		'500000',
		'--closes',
		'20',
		'--due',
		'25',
		'--color',
		'blue'
	];
}

function purchase(date: string, amount: string, description: string): string[] {
	return [
		'card',
		'purchase',
		'--amount',
		amount,
		'--date',
		date,
		'--description',
		description,
		'--category',
		'farmacia'
	];
}

const SCENARIOS: Scenario[] = [
	{
		name: 'single-salary',
		seed: [accountOpen(), salaryPost('2026-12-05', SALARY, 'Salary'), salaryRecurring('5', '2026-12-01'), rent('10', '2026-12-01')],
		queries: [
			{ month: '2026-11', date: '2026-11-01' },
			{ month: '2026-11', date: '2026-11-15' },
			{ month: '2026-11', date: '2026-11-30' },
			{ month: '2026-12', date: '2026-12-01' },
			{ month: '2026-12', date: '2026-12-15' },
			{ month: '2026-12', date: '2026-12-31' },
			{ month: '2027-01', date: '2027-01-01' },
			{ month: '2027-01', date: '2027-01-15' },
			{ month: '2027-01', date: '2027-01-31' }
		]
	},
	{
		name: 'two-salaries',
		seed: [accountOpen(), salaryPost('2026-12-05', SALARY, 'Salary'), salaryPost('2026-12-20', '300000', 'Bonus salary')],
		queries: [
			{ month: '2026-12', date: '2026-12-01' },
			{ month: '2026-12', date: '2026-12-15' },
			{ month: '2026-12', date: '2026-12-20' },
			{ month: '2026-12', date: '2026-12-31' }
		]
	},
	{
		name: 'salary-day-31',
		seed: [accountOpen(), salaryRecurring('31', '2020-01-01'), rent('10', '2020-01-01')],
		queries: [
			{ month: '2026-01', date: '2026-01-01' },
			{ month: '2026-01', date: '2026-01-15' },
			{ month: '2026-01', date: '2026-01-31' },
			{ month: '2026-02', date: '2026-02-01' },
			{ month: '2026-02', date: '2026-02-15' },
			{ month: '2026-02', date: '2026-02-28' },
			{ month: '2026-03', date: '2026-03-01' },
			{ month: '2026-03', date: '2026-03-15' },
			{ month: '2026-03', date: '2026-03-31' }
		]
	},
	{
		name: 'no-income-ahead',
		seed: [accountOpen(), salaryPost('2026-12-05', SALARY, 'Salary')],
		queries: [
			{ month: '2026-11', date: '2026-11-01' },
			{ month: '2026-11', date: '2026-11-15' },
			{ month: '2026-11', date: '2026-11-30' },
			{ month: '2026-12', date: '2026-12-01' },
			{ month: '2026-12', date: '2026-12-15' },
			{ month: '2026-12', date: '2026-12-31' },
			{ month: '2027-01', date: '2027-01-01' },
			{ month: '2027-01', date: '2027-01-15' },
			{ month: '2027-01', date: '2027-01-31' }
		]
	},
	{
		name: 'salary-date',
		seed: [accountOpen(), salaryPost('2026-12-05', SALARY, 'Salary'), salaryRecurring('5', '2020-01-01'), rent('10', '2020-01-01')],
		queries: [
			{ month: '2026-12', date: '2026-12-01', flags: ['--salary-date', '2026-12-01'] },
			{ month: '2026-12', date: '2026-12-15', flags: ['--salary-date', '2026-12-01'] },
			{ month: '2026-12', date: '2026-12-31', flags: ['--salary-date', '2026-12-01'] }
		]
	},
	{
		name: 'real-over-planned',
		seed: [accountOpen(), salaryPost('2026-12-05', '700000', 'Paid early'), salaryRecurring('5', '2020-01-01', SALARY)],
		queries: [
			{ month: '2026-12', date: '2026-12-01' },
			{ month: '2026-12', date: '2026-12-15' },
			{ month: '2026-12', date: '2026-12-31' }
		]
	},
	{
		name: 'forecast-salary',
		seed: [
			accountOpen(),
			salaryPost('2026-12-05', SALARY, 'Salary'),
			[
				'forecast',
				'add',
				'--type',
				'income',
				'--name',
				'Salary forecast',
				'--amount',
				'800000',
				'--frequency',
				'monthly',
				'--date',
				'2027-01-07',
				'--category',
				'salario'
			]
		],
		queries: [
			{ month: '2026-12', date: '2026-12-01' },
			{ month: '2026-12', date: '2026-12-15' },
			{ month: '2026-12', date: '2026-12-31' },
			{ month: '2027-01', date: '2027-01-15' }
		]
	},
	{
		name: 'salary-ends',
		seed: [
			accountOpen(),
			salaryRecurring('5', '2026-12-01'),
			[
				'recurring',
				'add',
				'--type',
				'income',
				'--name',
				'Old salary',
				'--amount',
				'400000',
				'--day',
				'20',
				'--start',
				'2026-01-01',
				'--until',
				'2026-12-31',
				'--category',
				'salario'
			]
		],
		queries: [
			{ month: '2026-12', date: '2026-12-01' },
			{ month: '2026-12', date: '2026-12-15' },
			{ month: '2026-12', date: '2026-12-31' },
			{ month: '2027-01', date: '2027-01-15' }
		]
	},
	{
		name: 'forecast-day-31',
		seed: [
			accountOpen(),
			[
				'forecast',
				'add',
				'--type',
				'income',
				'--name',
				'Salary forecast',
				'--amount',
				'900000',
				'--frequency',
				'monthly',
				'--date',
				'2026-12-31',
				'--category',
				'salario'
			]
		],
		queries: [
			{ month: '2026-12', date: '2026-12-15' },
			{ month: '2026-12', date: '2026-12-31' },
			{ month: '2027-01', date: '2027-01-15' },
			{ month: '2027-02', date: '2027-02-15' },
			{ month: '2027-02', date: '2027-02-28' }
		]
	},
	{
		name: 'salary-date-without-income',
		seed: [accountOpen()],
		queries: [
			{ month: '2026-12', date: '2026-12-15', flags: ['--salary-date', '2026-12-01'] },
			{ month: '2026-12', date: '2026-12-31', flags: ['--salary-date', '2026-12-01'] }
		]
	},
	{
		name: 'planned-then-real',
		seed: [
			accountOpen(),
			salaryRecurring('5', '2020-01-01'),
			salaryPost('2027-01-03', '900000', 'Paid early next month')
		],
		queries: [
			{ month: '2026-12', date: '2026-12-15' },
			{ month: '2026-12', date: '2026-12-31' },
			{ month: '2027-01', date: '2027-01-15' }
		]
	},
	{
		name: 'card-window',
		seed: [
			accountOpen(),
			salaryPost('2026-12-05', SALARY, 'Salary'),
			salaryRecurring('5', '2020-01-01'),
			cardOpen(),
			purchase('2026-11-30', '1000', 'November'),
			purchase('2026-12-02', '2000', 'Early December'),
			purchase('2026-12-06', '3000', 'After the salary'),
			purchase('2026-12-12', '4000', 'Inside the pinned cycle'),
			purchase('2027-01-04', '5000', 'Cycle end'),
			purchase('2027-01-05', '6000', 'Next cycle')
		],
		queries: [
			{ month: '2026-12', date: '2026-12-15' },
			{ month: '2026-12', date: '2026-12-31' },
			{ month: '2026-12', date: '2026-12-15', flags: ['--salary-date', '2026-12-01'] },
			{ month: '2026-12', date: '2026-12-15', flags: ['--salary-date', '2026-12-10'] },
			{ month: '2026-12', date: '2026-12-31', flags: ['--salary-date', '2026-12-10'] }
		]
	}
];

interface Dump {
	accounts: unknown[];
	transactions: unknown[];
	recurrings: unknown[];
	forecasts: unknown[];
	cards: unknown[];
}

/**
 * Os ids e os carimbos de criação nascem do relógio e do `crypto.randomUUID` a
 * cada execução. Trocar por nomes estáveis deixa a fixture comparável entre
 * capturas, e nenhuma das saídas guardadas carrega id nem `createdAt` — o
 * `division daily` é capturado sem `--items`.
 */
function normalize(dump: Dump): Dump {
	const ids: Record<string, string> = {};
	const rename = (id: string, prefix: string, index: number): string => {
		const stable = `${prefix}_${index + 1}`;
		ids[id] = stable;
		return stable;
	};
	const stamp = (prefix: string, index: number): string =>
		`2026-01-01T00:00:${String(index).padStart(2, '0')}.000Z`;
	const accounts = (dump.accounts as Array<Record<string, unknown>>).map((row, index) => ({
		...row,
		id: rename(String(row.id), 'acc', index),
		createdAt: stamp('acc', index)
	}));
	const cards = (dump.cards as Array<Record<string, unknown>>).map((row, index) => ({
		...row,
		id: rename(String(row.id), 'card', index),
		createdAt: stamp('card', index)
	}));
	const recurrings = (dump.recurrings as Array<Record<string, unknown>>).map((row, index) => ({
		...row,
		id: rename(String(row.id), 'rec', index),
		accountId: ids[String(row.accountId)] ?? row.accountId,
		createdAt: stamp('rec', index)
	}));
	const forecasts = (dump.forecasts as Array<Record<string, unknown>>).map((row, index) => ({
		...row,
		id: rename(String(row.id), 'fc', index),
		accountId: ids[String(row.accountId)] ?? row.accountId,
		createdAt: stamp('fc', index)
	}));
	const transactions = (dump.transactions as Array<Record<string, unknown>>).map((row, index) => ({
		...row,
		id: rename(String(row.id), 'txn', index),
		accountId: ids[String(row.accountId)] ?? row.accountId,
		cardId: row.cardId === null ? null : (ids[String(row.cardId)] ?? row.cardId),
		createdAt: stamp('txn', index)
	}));
	return { accounts, transactions, recurrings, forecasts, cards };
}

function dump(file: string): Dump {
	const db = new Database(file, { readonly: true });
	try {
		const rows = (sql: string): Array<Record<string, unknown>> =>
			db.query(sql).all() as Array<Record<string, unknown>>;
		return {
			accounts: rows('SELECT id, type, name FROM accounts ORDER BY name'),
			transactions: rows(
				`SELECT id, date, description, type, amount, category, account_id AS accountId,
					card_id AS cardId, created_at AS createdAt
				FROM transactions ORDER BY date, created_at, id`
			),
			recurrings: rows(
				`SELECT id, name, category, type, expected_amount AS expectedAmount, due_day AS dueDay,
					starts_on AS startsOn, ends_on AS endsOn, account_id AS accountId,
					active, status_by_month AS statusByMonth, payments_by_month AS paymentsByMonth,
					created_at AS createdAt
				FROM recurrings ORDER BY created_at, id`
			),
			forecasts: rows(
				`SELECT id, name, amount, type, frequency, weekdays, ends_on AS endsOn,
					status_by_day AS statusByDay, payments_by_day AS paymentsByDay,
					amounts_by_day AS amountsByDay, excluded_dates AS excludedDates, date,
					category, account_id AS accountId
				FROM forecasts ORDER BY date, id`
			),
			cards: rows(
				`SELECT id, name, credit_limit AS limitAmount, closing_day AS closingDay,
					due_day AS dueDay, active, created_at AS createdAt
				FROM cards ORDER BY name`
			)
		};
	} finally {
		db.close();
	}
}

async function runScenario(scenario: Scenario): Promise<Record<string, unknown>> {
	const dir = mkdtempSync(join(tmpdir(), 'financeiro-cycle-'));
	const file = join(dir, 'ledger.sqlite');
	try {
		let accountId = '';
		let cardId = '';
		for (const args of scenario.seed) {
			if (args[0] === 'account' && args[1] === 'open') {
				accountId = await idOf(file, args);
				continue;
			}
			if (args[0] === 'card' && args[1] === 'open') {
				cardId = await idOf(file, args);
				continue;
			}
			const extra = args[0] === 'card' && args[1] === 'purchase' ? ['--card', cardId] : ['--account', accountId];
			await idOf(file, [...args, ...extra]);
		}

		const queries: unknown[] = [];
		for (const query of scenario.queries) {
			const [year] = query.month.split('-');
			const flags = query.flags ?? [];
			const dailyArgs = ['division', 'daily', '--month', query.month, '--date', query.date, ...flags];
			const dailyJson = await cli(file, [...dailyArgs, '--json=v1']);
			const dailyText = await cli(file, dailyArgs);
			const showJson = await cli(file, [
				'division',
				'show',
				'--month',
				String(Number(query.month.slice(5))),
				'--year',
				year,
				'--json=v1'
			]);
			const overviewJson = await cli(file, ['overview', '--month', query.month, '--json=v1']);
			queries.push({
				month: query.month,
				date: query.date,
				flags,
				daily: {
					envelope: JSON.parse(dailyJson),
					lines: dailyText.split('\n')
				},
				division: JSON.parse(showJson),
				overview: JSON.parse(overviewJson)
			});
		}

		return {
			scenario: scenario.name,
			seed: scenario.seed,
			dump: normalize(dump(file)),
			queries
		};
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

async function cliCommit(): Promise<string> {
	const proc = Bun.spawn(['git', '-C', CLI_ROOT, 'rev-parse', '--short', 'HEAD'], { stdout: 'pipe' });
	return (await new Response(proc.stdout).text()).trim();
}

mkdirSync(OUT, { recursive: true });
const commit = await cliCommit();

for (const scenario of SCENARIOS) {
	const captured = await runScenario(scenario);
	const document = {
		cli: { package: 'financeiro-cli', version: '0.4.3', commit },
		capturedAt: new Date().toISOString().slice(0, 10),
		...captured
	};
	writeFileSync(join(OUT, `${scenario.name}.json`), `${JSON.stringify(document, null, '\t')}\n`);
	console.log(`capturado ${scenario.name}`);
}
