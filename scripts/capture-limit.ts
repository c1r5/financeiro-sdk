#!/usr/bin/env bun
/**
 * Captura o oráculo do limite a partir do CLI. Semeia um banco SQLite por
 * cenário usando os próprios comandos do CLI e guarda a saída de
 * `division daily --json=v1` e o dump das tabelas que o limite lê, em
 * `src/__fixtures__/limit/`.
 *
 * Toda consulta usa `--sources recurrings,transactions,forecasts`: o padrão do
 * CLI deixa a previsão de fora e a faixa do SDK a inclui sempre.
 *
 * Uso: bun scripts/capture-limit.ts [caminho do financeiro-cli]
 */
import { Database } from 'bun:sqlite';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '..');
const CLI_ROOT = resolve(process.argv[2] ?? join(ROOT, '..', '..', '..', 'financeiro-cli'));
const CLI = join(CLI_ROOT, 'src', 'main.ts');
const OUT = join(ROOT, 'src', '__fixtures__', 'limit');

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

interface Step {
	args: string[];
	/** Nome do id que o passo devolve, para os passos seguintes referenciarem. */
	save?: string;
}

interface Query {
	month: string;
	date: string;
}

interface Scenario {
	name: string;
	steps: Step[];
	queries: Query[];
}

const SALARY = '1000000';

/** Conta corrente com salário real e a recorrência que projeta o próximo. */
function base(day: string, start = '2020-01-01'): Step[] {
	return [
		{
			args: ['account', 'open', '--type', 'checking', '--name', 'Checking', '--balance', '0'],
			save: 'checking'
		},
		{
			args: [
				'post',
				'--type',
				'income',
				'--amount',
				SALARY,
				'--date',
				`2026-12-${day}`,
				'--description',
				'Salary',
				'--category',
				'salario',
				'--account',
				'$checking'
			]
		},
		{
			args: [
				'recurring',
				'add',
				'--type',
				'income',
				'--name',
				'Salary',
				'--amount',
				SALARY,
				'--day',
				String(Number(day)),
				'--start',
				start,
				'--account',
				'$checking',
				'--category',
				'salario'
			]
		}
	];
}

function reserveAccount(): Step {
	return {
		args: [
			'account',
			'open',
			'--type',
			'savings',
			'--name',
			'Safe',
			'--balance',
			'0',
			'--category',
			'reserve'
		],
		save: 'safe'
	};
}

function debtRecurring(name: string, amount: string, day: string): Step {
	return {
		args: [
			'recurring',
			'add',
			'--type',
			'expense',
			'--name',
			name,
			'--amount',
			amount,
			'--day',
			day,
			'--start',
			'2020-01-01',
			'--account',
			'$checking',
			'--category',
			'divida'
		]
	};
}

function recurringExpense(name: string, amount: string, day: string, category: string): Step {
	return {
		args: [
			'recurring',
			'add',
			'--type',
			'expense',
			'--name',
			name,
			'--amount',
			amount,
			'--day',
			day,
			'--start',
			'2020-01-01',
			'--account',
			'$checking',
			'--category',
			category
		],
		save: name.toLowerCase()
	};
}

function expense(date: string, amount: string, description: string): Step {
	return {
		args: [
			'post',
			'--type',
			'expense',
			'--amount',
			amount,
			'--date',
			date,
			'--description',
			description,
			'--category',
			'mercado',
			'--account',
			'$checking'
		]
	};
}

function transfer(date: string, amount: string, description: string, target: string): Step {
	return {
		args: [
			'post',
			'--type',
			'transfer',
			'--amount',
			amount,
			'--date',
			date,
			'--description',
			description,
			'--category',
			'transferencia',
			'--account',
			'$checking',
			'--to',
			target
		]
	};
}

const SCENARIOS: Scenario[] = [
	// A fixture da RFC-018: dívida 320000 sobre teto 200000 e aporte 113000
	// sobre teto 100000. Trinta e um dias dão `floor(142000 / 31) = 4580`.
	{
		name: 'rfc018',
		steps: [
			...base('04'),
			reserveAccount(),
			debtRecurring('Loan', '200000', '15'),
			debtRecurring('Card bill', '120000', '25'),
			recurringExpense('Rent', '250000', '20', 'moradia'),
			expense('2026-12-05', '175000', 'Market'),
			transfer('2026-12-04', '113000', 'To the reserve', '$safe')
		],
		queries: [
			{ month: '2026-12', date: '2026-12-04' },
			{ month: '2026-12', date: '2026-12-05' }
		]
	},
	// Excesso maior que a sobra: o piso zera o líquido e sobra `net_negative`,
	// sem `negative_remaining`, porque a sobra bruta continua positiva.
	{
		name: 'excess-over-remaining',
		steps: [
			{
				args: ['account', 'open', '--type', 'checking', '--name', 'Checking', '--balance', '0'],
				save: 'checking'
			},
			debtRecurring('Loan', '200000', '15'),
			{
				args: [
					'post',
					'--type',
					'income',
					'--amount',
					'100000',
					'--date',
					'2026-12-04',
					'--description',
					'Small salary',
					'--category',
					'salario',
					'--account',
					'$checking'
				]
			},
			{
				args: [
					'recurring',
					'add',
					'--type',
					'income',
					'--name',
					'Salary',
					'--amount',
					'100000',
					'--day',
					'4',
					'--start',
					'2020-01-01',
					'--account',
					'$checking',
					'--category',
					'salario'
				]
			}
		],
		queries: [{ month: '2026-12', date: '2026-12-04' }]
	},
	// Sem renda o balde é zero e o CLI não fala de excesso: o aviso fica só em
	// `no_income` e `no_next_income`.
	{
		name: 'no-income',
		steps: [
			{
				args: ['account', 'open', '--type', 'checking', '--name', 'Checking', '--balance', '0'],
				save: 'checking'
			},
			debtRecurring('Loan', '120000', '15'),
			recurringExpense('Rent', '80000', '20', 'moradia')
		],
		queries: [{ month: '2026-12', date: '2026-12-15' }]
	},
	// Consulta antes da abertura: os dias contam do início do ciclo, não da
	// data pedida.
	{
		name: 'cycle-not-started',
		steps: [
			{
				args: ['account', 'open', '--type', 'checking', '--name', 'Checking', '--balance', '0'],
				save: 'checking'
			},
			{
				args: [
					'post',
					'--type',
					'income',
					'--amount',
					SALARY,
					'--date',
					'2026-12-20',
					'--description',
					'Salary',
					'--category',
					'salario',
					'--account',
					'$checking'
				]
			},
			recurringExpense('Rent', '250000', '25', 'moradia')
		],
		queries: [
			{ month: '2026-12', date: '2026-12-10' },
			{ month: '2026-12', date: '2026-12-20' }
		]
	},
	// Dois salários no mês: o ciclo fecha na véspera do segundo e uma consulta
	// depois do fim zera os dias restantes.
	{
		name: 'cycle-ended',
		steps: [
			...base('05'),
			{
				args: [
					'post',
					'--type',
					'income',
					'--amount',
					'300000',
					'--date',
					'2026-12-20',
					'--description',
					'Bonus salary',
					'--category',
					'salario',
					'--account',
					'$checking'
				]
			},
			expense('2026-12-10', '200000', 'Market')
		],
		queries: [
			{ month: '2026-12', date: '2026-12-19' },
			{ month: '2026-12', date: '2026-12-25' }
		]
	},
	// Recorrência dada como paga sem o lançamento vinculado.
	{
		name: 'missing-payment',
		steps: [
			...base('04'),
			recurringExpense('Internet', '15000', '10', 'contas'),
			{ args: ['recurring', 'pay', '--id', '$internet', '--month', '2026-12'], save: 'payment' },
			{ args: ['remove', '$payment'] }
		],
		queries: [{ month: '2026-12', date: '2026-12-15' }]
	},
	// Só o aporte passa do balde; a dívida fica dentro do teto.
	{
		name: 'reserve-excess',
		steps: [
			...base('04'),
			reserveAccount(),
			debtRecurring('Loan', '50000', '15'),
			transfer('2026-12-04', '180000', 'To the reserve', '$safe')
		],
		queries: [{ month: '2026-12', date: '2026-12-04' }]
	}
];

interface Dump {
	accounts: unknown[];
	transactions: unknown[];
	recurrings: unknown[];
	forecasts: unknown[];
	cards: unknown[];
}

/** Os ids nascem do `crypto.randomUUID`; nomes estáveis deixam a fixture comparável. */
function normalize(dump: Dump): Dump {
	const rename = new Map<string, string>();
	const stamp = (index: number): string => `2026-01-01T00:00:${String(index).padStart(2, '0')}.000Z`;

	const accounts = (dump.accounts as Array<Record<string, unknown>>).map((row, index) => {
		const id = `acc_${index + 1}`;
		rename.set(String(row.id), id);
		return { ...row, id, createdAt: stamp(index) };
	});
	const cards = (dump.cards as Array<Record<string, unknown>>).map((row, index) => {
		const id = `card_${index + 1}`;
		rename.set(String(row.id), id);
		return { ...row, id, createdAt: stamp(index) };
	});
	const recurrings: Array<Record<string, unknown>> = (
		dump.recurrings as Array<Record<string, unknown>>
	).map((row, index) => {
		const id = `rec_${index + 1}`;
		rename.set(String(row.id), id);
		return {
			...row,
			id,
			accountId: rename.get(String(row.accountId)) ?? row.accountId,
			createdAt: stamp(index)
		};
	});
	const forecasts: Array<Record<string, unknown>> = (
		dump.forecasts as Array<Record<string, unknown>>
	).map((row, index) => {
		const id = `fc_${index + 1}`;
		rename.set(String(row.id), id);
		return { ...row, id, accountId: rename.get(String(row.accountId)) ?? row.accountId };
	});
	const transactions = (dump.transactions as Array<Record<string, unknown>>).map((row, index) => {
		const id = `txn_${index + 1}`;
		rename.set(String(row.id), id);
		return {
			...row,
			id,
			accountId: rename.get(String(row.accountId)) ?? row.accountId,
			destinationAccountId:
				row.destinationAccountId === null
					? null
					: (rename.get(String(row.destinationAccountId)) ?? row.destinationAccountId),
			createdAt: stamp(index)
		};
	});
	// Os ponteiros de pagamento só podem ser reapontados depois que todas as
	// linhas têm nome novo; um ponteiro para lançamento apagado vira
	// `missing_<n>`, na ordem de leitura.
	const missing = new Map<string, string>();
	const pointerize = (raw: string): string => {
		const parsed = JSON.parse(raw) as Record<string, string>;
		const mapped: Record<string, string> = {};
		for (const [key, value] of Object.entries(parsed)) {
			const known = rename.get(value);
			if (known !== undefined) {
				mapped[key] = known;
				continue;
			}
			mapped[key] = missing.get(value) ?? `missing_${missing.size + 1}`;
			missing.set(value, mapped[key]);
		}
		return JSON.stringify(mapped);
	};
	const linked = recurrings.map((row) => ({
		...row,
		paymentsByMonth: pointerize(String(row.paymentsByMonth))
	}));
	const linkedForecasts = forecasts.map((row) => ({
		...row,
		paymentsByDay: pointerize(String(row.paymentsByDay))
	}));
	return { accounts, transactions, recurrings: linked, forecasts: linkedForecasts, cards };
}

function dump(file: string): Dump {
	const db = new Database(file, { readonly: true });
	try {
		const rows = (sql: string): Array<Record<string, unknown>> =>
			db.query(sql).all() as Array<Record<string, unknown>>;
		return {
			accounts: rows(
				`SELECT id, type, name, description, opening_balance AS openingBalance, active,
					category, created_at AS createdAt
				FROM accounts ORDER BY name`
			),
			transactions: rows(
				`SELECT id, date, description, type, amount, category, account_id AS accountId,
					destination_account_id AS destinationAccountId, card_id AS cardId,
					invoice_reference AS invoiceReference, created_at AS createdAt
				FROM transactions ORDER BY date, type, description, amount`
			),
			recurrings: rows(
				`SELECT id, name, category, type, expected_amount AS expectedAmount, due_day AS dueDay,
					starts_on AS startsOn, ends_on AS endsOn, account_id AS accountId, card_id AS cardId,
					active, status_by_month AS statusByMonth, payments_by_month AS paymentsByMonth,
					created_at AS createdAt
				FROM recurrings ORDER BY name`
			),
			forecasts: rows(
				`SELECT id, name, amount, type, frequency, weekdays, ends_on AS endsOn,
					status_by_day AS statusByDay, payments_by_day AS paymentsByDay,
					amounts_by_day AS amountsByDay, excluded_dates AS excludedDates, date,
					category, account_id AS accountId
				FROM forecasts ORDER BY name`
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
	const dir = mkdtempSync(join(process.env.TMPDIR ?? '/tmp', 'financeiro-limit-'));
	const file = join(dir, 'ledger.sqlite');
	try {
		const ids = new Map<string, string>();
		const expand = (args: string[]): string[] =>
			args.map((token) => {
				if (!token.startsWith('$')) return token;
				const id = ids.get(token.slice(1));
				if (id === undefined) throw new Error(`passo sem id: ${token}`);
				return id;
			});
		for (const step of scenario.steps) {
			const output = await cli(file, expand(step.args));
			if (step.save !== undefined) {
				const id = output.split('\n').at(-1)?.split(' ')[0] ?? '';
				if (id === '') throw new Error(`passo sem saída: ${step.args.join(' ')}`);
				ids.set(step.save, id);
			}
		}

		const queries: unknown[] = [];
		for (const query of scenario.queries) {
			const args = [
				'division',
				'daily',
				'--month',
				query.month,
				'--date',
				query.date,
				'--sources',
				'recurrings,transactions,forecasts'
			];
			const text = await cli(file, args);
			const envelope = JSON.parse(await cli(file, [...args, '--json=v1'])) as {
				data: Record<string, unknown>;
			};
			const data = envelope.data;
			const summary: Record<string, unknown> = {};
			for (const key of [
				'month',
				'asOf',
				'cycle',
				'income',
				'general',
				'basis',
				'committed',
				'spent',
				'spentCash',
				'spentCard',
				'remaining',
				'dailyLimit',
				'debts',
				'reserve',
				'netRemaining',
				'dailyLimitNet',
				'warnings'
			]) {
				summary[key] = data[key];
			}
			queries.push({
				month: query.month,
				date: query.date,
				lines: text.split('\n'),
				data: summary
			});
		}

		return {
			scenario: scenario.name,
			steps: scenario.steps.map((step) => step.args),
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
