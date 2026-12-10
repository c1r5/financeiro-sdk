#!/usr/bin/env bun
/**
 * Captura o oráculo do teto por categoria a partir do CLI. Semeia um banco
 * SQLite por cenário usando os próprios comandos do CLI e guarda a saída de
 * `budget show` nos três modos (texto, itens e JSON v1) em
 * `src/__fixtures__/budget/`.
 *
 * O `budget show` usa as fontes padrão do CLI (recorrências e lançamentos, sem
 * previsão) e a base `cash`; o SDK não escolhe fontes, ele consome as linhas
 * que o cliente separou. Cada cenário roda com `--date` explícito para a
 * captura não depender do relógio, e nenhum cenário usa cartão ou previsão: a
 * faixa do SDK inclui previsão sempre e o CLI não, então deixar previsão fora
 * das fixtures é o que mantém as duas leituras comparáveis.
 *
 * Os ids nascem do `crypto.randomUUID` e os carimbos do relógio; trocá-los por
 * nomes e datas estáveis, na ordem do conteúdo, deixa a fixture comparável
 * entre capturas.
 *
 * Uso: bun scripts/capture-budget.ts [caminho do financeiro-cli]
 */
import { Database } from 'bun:sqlite';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '..');
const CLI_ROOT = resolve(process.argv[2] ?? join(ROOT, '..', '..', '..', 'financeiro-cli'));
const CLI = join(CLI_ROOT, 'src', 'main.ts');
const OUT = join(ROOT, 'src', '__fixtures__', 'budget');

const MONTH = '2026-12';
const AS_OF = '2026-12-20';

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

interface Scenario {
	name: string;
	steps: Step[];
}

/** Conta corrente com salário real e a recorrência que abre o ciclo seguinte. */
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
				'1000000',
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
				'1000000',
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
		],
		save: description.toLowerCase().replaceAll(' ', '_')
	};
}

function ceiling(category: string, amount: string): Step {
	return { args: ['budget', 'set', '--category', category, '--amount', amount] };
}

const SCENARIOS: Scenario[] = [
	{
		name: 'over',
		steps: [...base(), expense('2026-12-10', '66000', 'Market', 'mercado'), ceiling('mercado', '60000')]
	},
	{
		name: 'near',
		steps: [...base(), expense('2026-12-10', '55000', 'Market', 'mercado'), ceiling('mercado', '60000')]
	},
	{
		name: 'ok',
		steps: [...base(), expense('2026-12-10', '30000', 'Market', 'mercado'), ceiling('mercado', '60000')]
	},
	{
		name: 'zero-ceiling',
		steps: [...base(), expense('2026-12-10', '1', 'Candy', 'mercado'), ceiling('mercado', '0')]
	},
	{
		// Realizado de 40000 mais comprometido de 25000: o saldo fica negativo
		// com 67%, então o negativo vence o percentual.
		name: 'negative-remaining',
		steps: [
			...base(),
			expense('2026-12-10', '40000', 'Market', 'mercado'),
			expense('2026-12-25', '25000', 'Next market', 'mercado'),
			ceiling('mercado', '60000')
		]
	},
	{
		// 54000 de 60000 é exatamente 90%, a fronteira do `near`.
		name: 'boundary',
		steps: [...base(), expense('2026-12-10', '54000', 'Market', 'mercado'), ceiling('mercado', '60000')]
	},
	{
		// Teto sem gasto e gasto sem teto no mesmo ciclo.
		name: 'unbudgeted',
		steps: [...base(), expense('2026-12-10', '5000', 'Pharmacy', 'farmacia'), ceiling('mercado', '60000')]
	},
	{
		// Três tetos e um gasto sem teto: o total tem que herdar o `over` da
		// farmácia, e o teto de moradia sem gasto continua no bloco.
		name: 'mixed',
		steps: [
			...base(),
			expense('2026-12-09', '55000', 'Market', 'mercado'),
			expense('2026-12-11', '12000', 'Pharmacy', 'farmacia'),
			expense('2026-12-12', '5000', 'Cinema', 'lazer'),
			ceiling('mercado', '60000'),
			ceiling('farmacia', '10000'),
			ceiling('moradia', '200000')
		]
	}
];

/** O texto e os itens carregam o id bruto; renomear põe tudo no mesmo vocabulário. */
function rename(value: string, renameMap: Map<string, string>): string {
	let result = value;
	for (const [raw, stable] of renameMap) {
		if (result.includes(raw)) result = result.replaceAll(raw, stable);
	}
	return result;
}

function renameItems(items: unknown, renameMap: Map<string, string>): Array<Record<string, unknown>> {
	if (!Array.isArray(items)) return [];
	return items.map((item) => {
		const record = { ...(item as Record<string, unknown>) };
		const id = String(record.id);
		const separator = id.indexOf(':');
		const prefix = separator === -1 ? '' : id.slice(0, separator + 1);
		const bare = separator === -1 ? id : id.slice(separator + 1);
		record.id = `${prefix}${renameMap.get(bare) ?? bare}`;
		return record;
	});
}

interface CategoryData {
	category: string;
	ceiling: number;
	spent: number;
	committed: number;
	remaining: number;
	percent: number | null;
	status: string;
	items?: Array<Record<string, unknown>>;
}

interface ShowData {
	month: string;
	asOf: string;
	currency: string;
	cycle: { start: string; end: string; daysRemaining: number };
	basis: string;
	ceiling: number;
	spent: number;
	committed: number;
	remaining: number;
	percent: number | null;
	status: string;
	categories: CategoryData[];
	unbudgeted: Array<{ category: string; spent: number }>;
	warnings: string[];
}

interface Dump {
	accounts: unknown[];
	transactions: unknown[];
	recurrings: unknown[];
	forecasts: unknown[];
	cards: unknown[];
	budgetCeilings: unknown[];
}

/**
 * Os ids nascem do `crypto.randomUUID` e os carimbos do relógio; trocar por
 * nomes e datas estáveis, atribuídos na ordem de leitura, deixa a fixture
 * comparável entre capturas.
 */
function normalize(dump: Dump, renameMap: Map<string, string>): Dump {
	const stamp = (index: number): string => `2026-01-01T00:00:${String(index).padStart(2, '0')}.000Z`;
	const accounts = (dump.accounts as Array<Record<string, unknown>>).map((row, index) => {
		const id = `acc_${index + 1}`;
		renameMap.set(String(row.id), id);
		return { ...row, id, createdAt: stamp(index) };
	});
	const cards = (dump.cards as Array<Record<string, unknown>>).map((row, index) => {
		const id = `card_${index + 1}`;
		renameMap.set(String(row.id), id);
		return { ...row, id, createdAt: stamp(index) };
	});
	const recurrings = (dump.recurrings as Array<Record<string, unknown>>).map((row, index) => {
		const id = `rec_${index + 1}`;
		renameMap.set(String(row.id), id);
		return {
			...row,
			id,
			accountId: renameMap.get(String(row.accountId)) ?? row.accountId,
			cardId: row.cardId === null ? null : (renameMap.get(String(row.cardId)) ?? row.cardId),
			createdAt: stamp(index)
		};
	});
	const forecasts = (dump.forecasts as Array<Record<string, unknown>>).map((row, index) => {
		const id = `fc_${index + 1}`;
		renameMap.set(String(row.id), id);
		return { ...row, id, accountId: renameMap.get(String(row.accountId)) ?? row.accountId };
	});
	const transactions = (dump.transactions as Array<Record<string, unknown>>).map((row, index) => {
		const id = `txn_${index + 1}`;
		renameMap.set(String(row.id), id);
		return {
			...row,
			id,
			accountId: renameMap.get(String(row.accountId)) ?? row.accountId,
			destinationAccountId:
				row.destinationAccountId === null
					? null
					: (renameMap.get(String(row.destinationAccountId)) ?? row.destinationAccountId),
			cardId: row.cardId === null ? null : (renameMap.get(String(row.cardId)) ?? row.cardId),
			createdAt: stamp(index)
		};
	});
	return { accounts, transactions, recurrings, forecasts, cards, budgetCeilings: dump.budgetCeilings };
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
			),
			budgetCeilings: rows('SELECT category, amount FROM category_budgets ORDER BY category')
		};
	} finally {
		db.close();
	}
}

async function runScenario(scenario: Scenario): Promise<Record<string, unknown>> {
	const dir = mkdtempSync(join(tmpdir(), 'financeiro-budget-'));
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

		// Ids e carimbos estáveis, atribuídos na ordem do conteúdo.
		const renameMap = new Map<string, string>();
		const captured = normalize(dump(file), renameMap);

		const query = ['budget', 'show', '--month', MONTH, '--date', AS_OF];
		const text = (await cli(file, query)).split('\n').map((line) => rename(line, renameMap));
		const itemsText = (await cli(file, [...query, '--items']))
			.split('\n')
			.map((line) => rename(line, renameMap));
		const envelope = JSON.parse(await cli(file, [...query, '--items', '--json=v1'])) as {
			ok: boolean;
			version?: string;
			data: ShowData;
		};
		const data = envelope.data;
		const summary: Record<string, unknown> = {};
		for (const key of [
			'month',
			'asOf',
			'currency',
			'cycle',
			'basis',
			'ceiling',
			'spent',
			'committed',
			'remaining',
			'percent',
			'status',
			'unbudgeted',
			'warnings'
		]) {
			summary[key] = data[key as keyof ShowData];
		}

		return {
			scenario: scenario.name,
			month: MONTH,
			asOf: AS_OF,
			steps: scenario.steps.map((step) => step.args),
			dump: captured,
			text,
			itemsText,
			data: {
				...summary,
				categories: data.categories.map((row) => ({
					...row,
					items: renameItems(row.items, renameMap)
				}))
			}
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
