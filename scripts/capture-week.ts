#!/usr/bin/env bun
/**
 * Captura o oráculo da semana a partir do CLI. Semeia um banco SQLite por
 * cenário com os próprios comandos do CLI e guarda `division weekly` nos dois
 * modos de início de semana (`mon` e `cycle`), em texto e JSON v1, com o ciclo
 * que `division daily` resolve para a mesma data.
 *
 * Os cenários usam salário real e a recorrência que projeta o próximo, sem
 * cartão nem previsão: a semana do SDK não fala de nenhum dos dois, e deixá-los
 * fora mantém as capturas comparáveis. Cada consulta usa `--date` explícito
 * para não depender do relógio.
 *
 * Uso: bun scripts/capture-week.ts [caminho do financeiro-cli]
 */
import { Database } from 'bun:sqlite';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '..');
const CLI_ROOT = resolve(process.argv[2] ?? join(ROOT, '..', '..', '..', 'financeiro-cli'));
const CLI = join(CLI_ROOT, 'src', 'main.ts');
const OUT = join(ROOT, 'src', '__fixtures__', 'week');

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
	mode: 'mon' | 'cycle';
}

interface Scenario {
	name: string;
	steps: Step[];
	queries: Query[];
}

const SALARY = '1000000';

/** Conta corrente com salário real e a recorrência que abre o ciclo seguinte. */
function base(day: string): Step[] {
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
				'2020-01-01',
				'--account',
				'$checking',
				'--category',
				'salario'
			]
		}
	];
}

/**
 * Segundo salário real em 12-20: o ciclo de dezembro fecha na véspera, em
 * 12-19, e é o que deixa uma semana ser cortada no último dia do ciclo.
 */
function secondSalary(): Step {
	return {
		args: [
			'post',
			'--type',
			'income',
			'--amount',
			SALARY,
			'--date',
			'2026-12-20',
			'--description',
			'Second salary',
			'--category',
			'salario',
			'--account',
			'$checking'
		]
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

/** Despesa recorrente ainda não paga: o CLI a soma no comprometido, não no gasto. */
function commitment(name: string, amount: string, day: string): Step {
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
			'moradia'
		]
	};
}

const SCENARIOS: Scenario[] = [
	// O salário cai no sábado 12-05 e o ciclo fecha em 2027-01-04. A consulta é
	// no domingo 12-06: a semana de segunda começa em 11-30, do ciclo anterior,
	// e sobe para o início do ciclo; em `cycle` o primeiro bloco já é o início.
	{
		name: 'cross-cycle',
		steps: [...base('05'), expense('2026-12-06', '30000', 'Market')],
		queries: [
			{ month: '2026-12', date: '2026-12-06', mode: 'mon' },
			{ month: '2026-12', date: '2026-12-06', mode: 'cycle' }
		]
	},
	// Segundo salário em 12-20 fecha o ciclo na véspera, 12-19. Consulta no
	// último dia: em `mon` a semana de 12-14 é cortada em 12-19, e em `cycle` o
	// terceiro bloco começa e termina no próprio último dia.
	{
		name: 'cycle-end',
		steps: [...base('05'), secondSalary(), expense('2026-12-17', '40000', 'Market')],
		queries: [
			{ month: '2026-12', date: '2026-12-19', mode: 'mon' },
			{ month: '2026-12', date: '2026-12-19', mode: 'cycle' }
		]
	},
	// Salário em 12-05 e outro em 12-15: o ciclo fecha em 12-14. A consulta em
	// 12-12 cai no bloco de `cycle` que termina no próprio fim do ciclo (12-12 a
	// 12-14), enquanto a semana de `mon` começa antes, na segunda 12-07.
	{
		name: 'two-cycles',
		steps: [
			...base('05'),
			{
				args: [
					'post',
					'--type',
					'income',
					'--amount',
					SALARY,
					'--date',
					'2026-12-15',
					'--description',
					'Second salary',
					'--category',
					'salario',
					'--account',
					'$checking'
				]
			},
			expense('2026-12-10', '25000', 'Market')
		],
		queries: [
			{ month: '2026-12', date: '2026-12-12', mode: 'mon' },
			{ month: '2026-12', date: '2026-12-12', mode: 'cycle' }
		]
	},
	// Salário no dia 20: o ciclo vai de 12-20 a 01-19 e a consulta em 12-31 cai
	// numa semana que atravessa o mês. Em `cycle` o bloco começa na terça 12-27;
	// em `mon`, na segunda 12-28.
	{
		name: 'salary-mid-month',
		steps: [...base('20'), expense('2026-12-31', '50000', 'Market')],
		queries: [
			{ month: '2026-12', date: '2026-12-31', mode: 'mon' },
			{ month: '2026-12', date: '2026-12-31', mode: 'cycle' }
		]
	},
	// Quarta-feira 2027-01-13: a semana de `mon` começa na segunda 01-11 e em
	// `cycle` cai no segundo bloco, que começa na terça 01-12.
	{
		name: 'mon-wednesday',
		steps: [...base('05'), expense('2027-01-13', '60000', 'Market')],
		queries: [
			{ month: '2027-01', date: '2027-01-13', mode: 'mon' },
			{ month: '2027-01', date: '2027-01-13', mode: 'cycle' }
		]
	},
	// 220000 de gasto contra 16000 de limite líquido: a semana fica `over` e o
	// excesso de 171000 sobre o teto de 49000 zera a capacidade seguinte.
	{
		name: 'overtake-zero',
		steps: [...base('05'), expense('2026-12-06', '220000', 'Market')],
		queries: [{ month: '2026-12', date: '2026-12-06', mode: 'mon' }]
	},
	// Consulta antes do salário: o ciclo já é o de 12-05 e a semana de segunda,
	// que começaria em 11-30, começa no próprio início do ciclo.
	{
		name: 'before-cycle',
		steps: [...base('05'), expense('2026-12-06', '30000', 'Market')],
		queries: [
			{ month: '2026-12', date: '2026-12-03', mode: 'mon' },
			{ month: '2026-12', date: '2026-12-03', mode: 'cycle' }
		]
	},
	// 120928 de capacidade 135114 é 90% exato, a fronteira do `near`.
	{
		name: 'near-90',
		steps: [...base('05'), expense('2026-12-06', '120928', 'Market')],
		queries: [{ month: '2026-12', date: '2026-12-06', mode: 'mon' }]
	},
	// O aluguel comprometido consome a sobra inteira: o limite líquido é zero e
	// não há percentual a comparar.
	{
		name: 'zero-limit',
		steps: [...base('05'), commitment('Rent', '700000', '20')],
		queries: [{ month: '2026-12', date: '2026-12-06', mode: 'mon' }]
	},
	// 400000 comprometidos dentro da semana: o CLI fica `over`, porque desconta o
	// comprometido para decidir o status. O SDK só recebe o gasto e fica `ok`; a
	// diferença é a que a assinatura de `overtakeRule` documenta.
	{
		name: 'committed',
		steps: [...base('05'), commitment('Rent', '400000', '8')],
		queries: [{ month: '2026-12', date: '2026-12-06', mode: 'mon' }]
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
	const recurrings = (dump.recurrings as Array<Record<string, unknown>>).map((row, index) => {
		const id = `rec_${index + 1}`;
		rename.set(String(row.id), id);
		return {
			...row,
			id,
			accountId: rename.get(String(row.accountId)) ?? row.accountId,
			createdAt: stamp(index)
		};
	});
	const forecasts = (dump.forecasts as Array<Record<string, unknown>>).map((row, index) => {
		const id = `fc_${index + 1}`;
		rename.set(String(row.id), id);
		return {
			...row,
			id,
			accountId: rename.get(String(row.accountId)) ?? row.accountId,
			createdAt: stamp(index)
		};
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
	return { accounts, transactions, recurrings, forecasts, cards };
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
	const dir = mkdtempSync(join(tmpdir(), 'financeiro-week-'));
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
			const daily = JSON.parse(
				await cli(file, [
					'division',
					'daily',
					'--month',
					query.month,
					'--date',
					query.date,
					'--json=v1'
				])
			) as { data: { cycle: { start: string; end: string } } };
			const args = [
				'division',
				'weekly',
				'--month',
				query.month,
				'--date',
				query.date,
				'--week-start',
				query.mode
			];
			const lines = (await cli(file, args)).split('\n');
			const envelope = JSON.parse(await cli(file, [...args, '--json=v1'])) as {
				data: Record<string, unknown>;
			};
			const data = envelope.data;
			const summary: Record<string, unknown> = {};
			for (const key of [
				'month',
				'asOf',
				'weekStart',
				'weekEnd',
				'days',
				'cap',
				'spent',
				'committed',
				'remaining',
				'percent',
				'average',
				'threshold',
				'overage',
				'nextWeekDeduction',
				'nextWeekCap',
				'dailyLimitNet',
				'status',
				'weekStartMode'
			]) {
				summary[key] = data[key];
			}
			queries.push({
				month: query.month,
				date: query.date,
				cycle: daily.data.cycle,
				lines,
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
