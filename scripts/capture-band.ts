#!/usr/bin/env bun
/**
 * Captura o oráculo da faixa a partir do CLI. Semeia um banco SQLite por
 * cenário usando os próprios comandos do CLI e guarda a saída de
 * `division daily --items` (texto e JSON v1) e o dump das tabelas que a faixa
 * lê, em `src/__fixtures__/band/`.
 *
 * Toda consulta usa `--sources recurrings,transactions,forecasts`: o padrão do
 * CLI deixa a previsão de fora e a faixa do SDK a inclui sempre.
 *
 * Nenhum cenário tem dois itens na mesma data. O CLI ordena por data e
 * desempata pelo id, que nasce aleatório; com empate a captura mudaria de
 * ordem a cada execução.
 *
 * Uso: bun scripts/capture-band.ts [caminho do financeiro-cli]
 */
import { Database } from 'bun:sqlite';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '..');
const CLI_ROOT = resolve(process.argv[2] ?? join(ROOT, '..', '..', '..', 'financeiro-cli'));
const CLI = join(CLI_ROOT, 'src', 'main.ts');
const OUT = join(ROOT, 'src', '__fixtures__', 'band');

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
	basis: 'cash' | 'cash+card';
}

interface Scenario {
	name: string;
	steps: Step[];
	queries: Query[];
}

const SALARY = '1000000';

/** Conta corrente com salário real e a recorrência que projeta o próximo. */
function base(): Step[] {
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
				'2026-12-05',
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
				'5',
				'--start',
				'2020-01-01',
				'--account',
				'$checking',
				'--category',
				'salario'
			]
		}
	];
}

function secondAccount(): Step {
	return {
		args: ['account', 'open', '--type', 'checking', '--name', 'Second', '--balance', '0'],
		save: 'second'
	};
}

function card(): Step {
	return {
		args: [
			'card',
			'open',
			'--name',
			'Visa',
			'--limit',
			'900000',
			'--closes',
			'20',
			'--due',
			'25',
			'--color',
			'blue'
		],
		save: 'visa'
	};
}

function purchase(date: string, amount: string, description: string): Step {
	return {
		args: [
			'card',
			'purchase',
			'--card',
			'$visa',
			'--amount',
			amount,
			'--date',
			date,
			'--description',
			description,
			'--category',
			'farmacia'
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

function expense(date: string, amount: string, description: string, category: string): Step {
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
			category,
			'--account',
			'$checking'
		]
	};
}

function transfer(date: string, amount: string, description: string): Step {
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
			'$second'
		]
	};
}

function payInvoice(date: string, amount: string): Step {
	return {
		args: [
			'card',
			'pay',
			'--card',
			'$visa',
			'--account',
			'$checking',
			'--amount',
			amount,
			'--reference',
			'2026-12',
			'--date',
			date
		]
	};
}

const SCENARIOS: Scenario[] = [
	{
		name: 'four-cases',
		steps: [
			...base(),
			secondAccount(),
			card(),
			// Valor base da fatura: `card-expense` de categoria de cartão que a faixa ignora.
			{ args: ['card', 'base', '--card', '$visa', '--reference', '2026-12', '--amount', '3000'] },
			purchase('2026-11-30', '1000', 'Before the window'),
			purchase('2026-12-02', '5000', 'Before the salary'),
			purchase('2026-12-10', '7000', 'Realized'),
			purchase('2026-12-15', '11000', 'On the cutoff'),
			purchase('2026-12-21', '9000', 'Open invoice'),
			purchase('2027-01-06', '2000', 'After the cycle'),
			// Fatura paga pela metade: `invoice-payment` não entra na faixa.
			payInvoice('2026-12-16', '6000'),
			recurringExpense('Rent', '200000', '20', 'moradia'),
			recurringExpense('Internet', '15000', '11', 'contas'),
			{ args: ['recurring', 'pay', '--id', '$internet', '--month', '2026-12'] },
			{
				args: [
					'forecast',
					'add',
					'--type',
					'expense',
					'--frequency',
					'daily',
					'--name',
					'Lunch',
					'--amount',
					'3000',
					'--date',
					'2026-12-07',
					'--weekdays',
					'1',
					'--category',
					'alimentacao',
					'--account',
					'$checking'
				],
				save: 'lunch'
			},
			{ args: ['forecast', 'edit', '--id', '$lunch', '--date', '2026-12-07', '--amount', '5000'] },
			{ args: ['forecast', 'pay', '--id', '$lunch', '--date', '2026-12-07'] },
			{
				args: [
					'forecast',
					'add',
					'--type',
					'expense',
					'--frequency',
					'monthly',
					'--name',
					'Gym',
					'--amount',
					'12000',
					'--date',
					'2026-12-18',
					'--category',
					'assinaturas',
					'--account',
					'$checking'
				]
			},
			expense('2026-12-09', '40000', 'Market', 'mercado'),
			expense('2026-12-22', '30000', 'Next market', 'mercado'),
			transfer('2026-12-08', '25000', 'To second')
		],
		queries: [
			{ month: '2026-12', date: '2026-12-15', basis: 'cash+card' },
			{ month: '2026-12', date: '2026-12-15', basis: 'cash' },
			{ month: '2026-12', date: '2026-12-01', basis: 'cash+card' },
			{ month: '2026-12', date: '2026-12-31', basis: 'cash+card' }
		]
	},
	{
		name: 'card-basis',
		steps: [
			...base(),
			card(),
			purchase('2026-11-30', '1000', 'Before the window'),
			purchase('2026-12-02', '5000', 'Before the salary'),
			purchase('2026-12-10', '7000', 'Realized'),
			purchase('2026-12-20', '9000', 'Ahead of the cutoff')
		],
		queries: [
			{ month: '2026-12', date: '2026-12-15', basis: 'cash' },
			{ month: '2026-12', date: '2026-12-15', basis: 'cash+card' }
		]
	},
	{
		name: 'half-invoice',
		steps: [...base(), card(), purchase('2026-12-08', '10000', 'First'), purchase('2026-12-12', '4000', 'Second'), payInvoice('2026-12-18', '7000')],
		queries: [
			{ month: '2026-12', date: '2026-12-20', basis: 'cash+card' },
			{ month: '2026-12', date: '2026-12-20', basis: 'cash' },
			{ month: '2026-12', date: '2026-12-28', basis: 'cash+card' }
		]
	},
	{
		name: 'transfer',
		steps: [
			...base(),
			secondAccount(),
			expense('2026-12-09', '5000', 'Market', 'mercado'),
			transfer('2026-12-10', '30000', 'To second')
		],
		queries: [
			{ month: '2026-12', date: '2026-12-15', basis: 'cash' },
			{ month: '2026-12', date: '2026-12-15', basis: 'cash+card' }
		]
	},
	{
		name: 'forecast-value',
		steps: [
			...base(),
			{
				args: [
					'forecast',
					'add',
					'--type',
					'expense',
					'--frequency',
					'daily',
					'--name',
					'Lunch',
					'--amount',
					'3000',
					'--date',
					'2026-12-07',
					'--weekdays',
					'1',
					'--category',
					'alimentacao',
					'--account',
					'$checking'
				],
				save: 'lunch'
			},
			{ args: ['forecast', 'edit', '--id', '$lunch', '--date', '2026-12-07', '--amount', '6000'] },
			{ args: ['forecast', 'pay', '--id', '$lunch', '--date', '2026-12-07'] },
			{
				args: [
					'forecast',
					'add',
					'--type',
					'expense',
					'--frequency',
					'monthly',
					'--name',
					'Gym',
					'--amount',
					'12000',
					'--date',
					'2026-12-18',
					'--category',
					'assinaturas',
					'--account',
					'$checking'
				]
			}
		],
		queries: [
			{ month: '2026-12', date: '2026-12-15', basis: 'cash' },
			{ month: '2026-12', date: '2026-12-15', basis: 'cash+card' }
		]
	},
	{
		name: 'missing-payment',
		steps: [
			...base(),
			recurringExpense('Internet', '15000', '10', 'contas'),
			{ args: ['recurring', 'pay', '--id', '$internet', '--month', '2026-12'], save: 'internetPayment' },
			// Apagar o pagamento deixa o mês `paid` sem ponteiro: o CLI marca
			// `missing_payment` e conta o valor esperado.
			{ args: ['remove', '$internetPayment'] }
		],
		queries: [
			{ month: '2026-12', date: '2026-12-15', basis: 'cash' },
			{ month: '2026-12', date: '2026-12-15', basis: 'cash+card' }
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
 * Reaponta os ids guardados dentro de um JSON de colunas (`paymentsByMonth`).
 * Um ponteiro para lançamento apagado não tem nome novo; ele vira
 * `missing_<n>`, na ordem de leitura, para a fixture não variar entre capturas.
 */
function renamePointers(
	raw: string,
	rename: Map<string, string>,
	missing: Map<string, string>
): string {
	const parsed = JSON.parse(raw) as Record<string, string>;
	const mapped: Record<string, string> = {};
	for (const [key, value] of Object.entries(parsed)) {
		const known = rename.get(value);
		if (known !== undefined) {
			mapped[key] = known;
			continue;
		}
		let placeholder = missing.get(value);
		if (placeholder === undefined) {
			placeholder = `missing_${missing.size + 1}`;
			missing.set(value, placeholder);
		}
		mapped[key] = placeholder;
	}
	return JSON.stringify(mapped);
}

/**
 * Os ids nascem do `crypto.randomUUID` e os carimbos do relógio. Trocar por
 * nomes estáveis, atribuídos na ordem do conteúdo, deixa a fixture comparável
 * entre capturas.
 */
function normalize(dump: Dump, rename: Map<string, string>): Dump {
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
			cardId: row.cardId === null ? null : (rename.get(String(row.cardId)) ?? row.cardId),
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
			cardId: row.cardId === null ? null : (rename.get(String(row.cardId)) ?? row.cardId),
			createdAt: stamp(index)
		};
	});
	// Os ponteiros de pagamento só podem ser reapontados depois que todas as
	// linhas têm nome novo.
	const missing = new Map<string, string>();
	const linked = recurrings.map((row) => ({
		...row,
		paymentsByMonth: renamePointers(String(row.paymentsByMonth), rename, missing)
	}));
	const linkedForecasts = forecasts.map((row) => ({
		...row,
		paymentsByDay: renamePointers(String(row.paymentsByDay), rename, missing)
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

/** Os itens do JSON já vêm renomeados; o texto do `--items` ainda carrega o id bruto. */
function renameLine(line: string, rename: Map<string, string>): string {
	let result = line;
	for (const [raw, stable] of rename) {
		if (result.includes(raw)) result = result.replaceAll(raw, stable);
	}
	return result;
}

/** Os itens carregam o id bruto; renomear deixa fixture e dump no mesmo vocabulário. */
function renameItems(items: unknown, rename: Map<string, string>): Array<Record<string, unknown>> {
	if (!Array.isArray(items)) return [];
	return items.map((item) => {
		const record = { ...(item as Record<string, unknown>) };
		const id = String(record.id);
		const separator = id.indexOf(':');
		const prefix = separator === -1 ? '' : id.slice(0, separator + 1);
		const bare = separator === -1 ? id : id.slice(separator + 1);
		record.id = `${prefix}${rename.get(bare) ?? bare}`;
		return record;
	});
}

async function runScenario(scenario: Scenario): Promise<Record<string, unknown>> {
	const dir = mkdtempSync(join(process.env.TMPDIR ?? '/tmp', 'financeiro-band-'));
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

		const rename = new Map<string, string>();
		const captured = normalize(dump(file), rename);

		const queries: unknown[] = [];
		for (const query of scenario.queries) {
			const args = [
				'division',
				'daily',
				'--month',
				query.month,
				'--date',
				query.date,
				'--basis',
				query.basis,
				'--sources',
				'recurrings,transactions,forecasts',
				'--items'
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
				'warnings'
			]) {
				summary[key] = data[key];
			}
			queries.push({
				month: query.month,
				date: query.date,
				basis: query.basis,
				lines: text.split('\n').map((line) => renameLine(line, rename)),
				data: {
					...summary,
					commitments: renameItems(data.commitments, rename),
					expenses: renameItems(data.expenses, rename)
				}
			});
		}

		return {
			scenario: scenario.name,
			steps: scenario.steps.map((step) => step.args),
			dump: captured,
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
