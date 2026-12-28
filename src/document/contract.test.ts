import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { IdGenerator } from '../ledger/ports/id-generator';
import { DOCUMENT_KEYS, DOCUMENT_VERSION, emptyDocument, renderDocumentMarkdown, validateDocument, type DocumentV25, type DocumentV27 } from './schema';
import { migrateDocument } from './migrate';
import { readDocument } from './read';
import { serializeDocument, writeDocument } from './write';
import type { DocumentStore } from './store';

function sequentialIds(prefix = 'mig'): IdGenerator {
	let n = 0;
	return { newId: () => `${prefix}-${++n}` };
}

function memoryStore(initial: string | null): DocumentStore {
	let text = initial;
	return {
		read: async () => text,
		write: async (next) => {
			text = next;
		},
		remove: async () => {
			text = null;
		}
	};
}

async function roundTrip(raw: unknown, ids: IdGenerator): Promise<{ first: string; second: string; version: number }> {
	const store = memoryStore(JSON.stringify(raw));
	const document = await readDocument(store, ids);
	expect(document).not.toBeNull();
	expect(document?.version).toBe(DOCUMENT_VERSION);
	expect(validateDocument(document!)).toBe(true);
	await writeDocument(store, document!);
	const first = (await store.read()) ?? '';
	expect(first).toBe(serializeDocument(document!));
	const again = await readDocument(store, sequentialIds('other'));
	expect(again).not.toBeNull();
	await writeDocument(store, again!);
	const second = (await store.read()) ?? '';
	return { first, second, version: again!.version };
}

const v1 = {
	configuracao: { moeda: 'BRL' },
	contas: [
		{
			id: 'cc',
			tipo: 'corrente',
			nome: 'Nubank',
			descricao: '',
			saldoInicial: 0,
			ativa: true,
			criadoEm: '2026-01-01T00:00:00.000Z'
		}
	],
	transacoes: [
		{
			id: 'salario',
			data: '2026-01-05',
			descricao: 'Salário',
			tipo: 'entrada',
			valor: 250000,
			categoria: 'salario',
			contaId: 'cc',
			criadoEm: '2026-01-05T12:00:00.000Z'
		},
		{
			id: 'pag-ledger',
			data: '2026-01-10',
			descricao: 'Fatura',
			tipo: 'pagamento-fatura',
			valor: 8000,
			categoria: 'cartao-credito',
			contaId: 'cc',
			cartaoId: 'card-1',
			criadoEm: '2026-01-10T12:00:00.000Z'
		}
	],
	cartoes: [
		{
			id: 'card-1',
			nome: 'Nubank',
			limite: 500000,
			diaFechamento: 10,
			diaVencimento: 17,
			cor: '#8A05BE',
			ativo: true,
			criadoEm: '2026-01-01T00:00:00.000Z'
		}
	],
	transacoesCartao: [
		{
			id: 'tc-gasto',
			cartaoId: 'card-1',
			data: '2026-01-08',
			descricao: 'Farmácia',
			valor: 3000,
			tipo: 'gasto',
			categoria: 'farmacia',
			faturaReferencia: '2026-01',
			criadoEm: '2026-01-08T12:00:00.000Z'
		},
		{
			id: 'tc-pag',
			cartaoId: 'card-1',
			data: '2026-01-10',
			descricao: 'Fatura',
			valor: 8000,
			tipo: 'pagamento',
			categoria: 'cartao-credito',
			faturaReferencia: '2026-01',
			transacaoLedgerId: 'pag-ledger',
			criadoEm: '2026-01-10T12:00:00.000Z'
		}
	],
	versao: 1
};

/** Recorte do export v18 do CLI (`import-inspect.test.ts`), chaves em português. */
const v18 = {
	versao: 18,
	configuracao: {
		moeda: 'BRL',
		divisao: { geral: 70, dividas: 20, reserva: 10 },
		margemSeguranca: 10000
	},
	contas: [
		{
			id: 'acc-1',
			tipo: 'corrente',
			nome: 'Cash',
			descricao: '',
			saldoInicial: 0,
			ativa: true,
			criadoEm: '2026-10-01T00:00:00.000Z'
		}
	],
	cartoes: [
		{
			id: 'card-1',
			nome: 'Nubank',
			limite: 500000,
			diaFechamento: 10,
			diaVencimento: 17,
			cor: '#8A05BE',
			ativo: true,
			criadoEm: '2026-09-01T00:00:00.000Z'
		}
	],
	transacoes: [
		{
			id: 'tx-exp',
			data: '2026-11-05',
			descricao: 'Ótica',
			tipo: 'saida',
			valor: 900,
			categoria: 'divida',
			contaId: 'acc-1',
			criadoEm: '2026-11-05T00:00:00.000Z'
		},
		{
			id: 'tx-old',
			data: '2026-10-04',
			descricao: 'Old',
			tipo: 'gasto-cartao',
			valor: 100,
			categoria: 'farmacia',
			contaId: 'card-1',
			cartaoId: 'card-1',
			faturaReferencia: '2026-10',
			criadoEm: '2026-10-04T00:00:00.000Z'
		}
	],
	recorrentes: [
		{
			id: 'rec-debt',
			nome: 'Otica',
			categoria: 'divida',
			tipo: 'saida',
			valorEsperado: 900,
			diaVencimento: 5,
			dataInicio: '2026-09-05',
			contaId: 'acc-1',
			ativa: true,
			statusPorMes: { '2026-11': 'paga' },
			pagamentosPorMes: { '2026-11': 'tx-exp' },
			criadoEm: '2026-09-05T00:00:00.000Z'
		}
	],
	historicoSimulacoes: [
		{
			id: 'fc-1',
			nome: 'Havan',
			valor: 11999,
			tipo: 'saida',
			data: '2027-01-10',
			categoria: 'divida',
			frequencia: 'mensal',
			dataFim: '2027-02-10'
		}
	]
};

const v24 = {
	...emptyDocument(),
	version: 24,
	reserves: [{ targetMonths: 6 }]
};

const v19 = {
	...emptyDocument(),
	version: 19,
	settings: { currency: 'BRL', split: { general: 70, debts: 20, reserve: 10 }, safetyMargin: 10000 },
	accounts: [
		{
			id: 'cc',
			type: 'checking',
			name: 'Cash',
			description: '',
			openingBalance: 0,
			active: true,
			createdAt: '2026-03-01T00:00:00.000Z'
		}
	],
	transactions: [
		{
			id: 't1',
			date: '2026-03-01',
			description: 'Salário',
			type: 'income',
			amount: 250000,
			category: 'salary',
			accountId: 'cc',
			createdAt: '2026-03-01T12:00:00.000Z'
		}
	],
	forecasts: [
		{
			id: 'fc-1',
			name: 'Havan',
			amount: 11999,
			type: 'expense',
			frequency: 'monthly',
			date: '2027-01-10',
			category: 'debt',
			endsOn: '2027-02-10'
		}
	]
};

test('v21 sobe até v26, incluindo os campos legados do fundo e do rollover', () => {
	const v21 = {
		...emptyDocument(),
		version: 21,
		funds: [{
			id: 'fund_1',
			name: 'IPVA 2027',
			category: 'taxes',
			target: 180000,
			due: '2027-01-10',
			start: '2026-12-05',
			movements: [{ date: '2026-12-05', amount: 90000, kind: 'accrue' }]
		}],
		rollovers: [
			{
				category: 'groceries',
				mode: 'surplus',
				baseCeiling: 60000,
				reserveAccountId: 'acc_2',
				startMonth: '2026-11',
				history: [{ month: '2026-11', spent: 50000, committed: 0 }],
				sweeps: [{ month: '2026-12', amount: 13000, transactionId: 'txn_1' }]
			}
		]
	};
	const migrated = migrateDocument(v21, sequentialIds());
	expect(migrated.version).toBe(27);
	expect(migrated.funds[0]).toEqual({
		id: 'fund_1', name: 'IPVA 2027', category: 'taxes', target: 180000,
		due: '2027-01-10', start: '2026-12-05', movements: [{ id: 'legacy-2026-12-05-90000-0', date: '2026-12-05', amount: 90000, kind: 'accrue' }],
		active: true
	});
	expect(migrated.rollovers[0]).toEqual({
		category: 'groceries',
		mode: 'surplus',
		baseCeiling: 60000,
		reserveAccountId: 'acc_2',
		startMonth: '2026-11',
		history: [{ month: '2026-11', spent: 50000, committed: 0 }],
		sweeps: [{ month: '2026-12', amount: 13000, transactionId: 'txn_1' }]
	});
});

test('v22 sobe até v26 com fundos ativos e movimentos compatíveis', () => {
	const v22 = {
		...emptyDocument(),
		version: 22,
		funds: [{
			id: 'fund_1', name: 'IPVA 2027', category: 'taxes', target: 180000,
			due: '2027-01-10', start: '2026-12-05', movements: [
				{ date: '2026-12-05', amount: 90000, kind: 'accrue' },
				{ date: '2027-01-10', amount: 180000, kind: 'spend' }
			]
		}]
	};
	const migrated = migrateDocument(v22, sequentialIds());
	expect(migrated.version).toBe(27);
	expect(migrated.funds[0]).toEqual({
		id: 'fund_1', name: 'IPVA 2027', category: 'taxes', target: 180000,
		due: '2027-01-10', start: '2026-12-05', active: true,
		movements: [
			{ id: 'legacy-2026-12-05-90000-0', date: '2026-12-05', amount: 90000, kind: 'accrue' },
			{ id: 'legacy-2027-01-10-180000-1', date: '2027-01-10', amount: 180000, kind: 'spend' }
		]
	});
});

test('documento v27 preserva o estado e os metadados opcionais das dívidas', () => {
	const raw = {
		...emptyDocument(),
		version: 23,
		debtPlans: [
			{ id: 'dbt_a', name: 'Cartão', balance: 30000, monthlyRateBps: 500, minimumPayment: 5000, dueDay: 10, recurringId: 'rec_a' },
			{ id: 'dbt_b', name: 'Loja', balance: 20000, monthlyRateBps: 0, minimumPayment: 5000, active: false }
		]
	};
	const migrated = migrateDocument(raw, sequentialIds());
	expect(migrated.debtPlans).toEqual([
		{ id: 'dbt_a', name: 'Cartão', balance: 30000, monthlyRateBps: 500, minimumPayment: 5000, active: true, dueDay: 10, recurringId: 'rec_a' },
		{ id: 'dbt_b', name: 'Loja', balance: 20000, monthlyRateBps: 0, minimumPayment: 5000, active: false }
	]);
});

test('a v24 migra metadados da meta de reserva e snapshots vazios para v26', () => {
	const migrated = migrateDocument(v24, sequentialIds());
	expect(migrated.version).toBe(27);
	expect(migrated.reserves).toEqual([{ targetMonths: 6, monthlyContribution: 0, updatedAt: '' }]);
	expect(migrated.networthSnapshots).toEqual([]);
});

test('v25 preserva ativos legados e inclui snapshots vazios em v26', () => {
	const legacy: DocumentV25 = {
		...emptyDocument(),
		version: 25,
		networth: [{ id: 'asset_old', name: 'Casa', kind: 'property', value: 3500000, active: true }]
	};
	const migrated = migrateDocument(legacy, sequentialIds());
	expect(migrated.version).toBe(27);
	expect(migrated.networth).toEqual([legacy.networth[0]]);
	expect(migrated.networthSnapshots).toEqual([]);
});

test('a v26 preserva o fechamento legado e preenche os campos novos da v27', () => {
	const v26 = {
		...emptyDocument(),
		version: 26,
		closes: [
			{
				month: '2026-11',
				cycle: { start: '2026-11-01', end: '2026-11-30' },
				basis: 'cash',
				planned: 110000,
				actual: 120000,
				variance: -10000,
				varianceBps: -909,
				categories: [{ category: 'groceries', planned: 60000, actual: 70000, variance: -10000 }],
				openCommitments: 15000,
				warnings: [{ code: 'month_open' }]
			}
		]
	};
	const migrated = migrateDocument(v26, sequentialIds());
	expect(migrated.version).toBe(27);
	expect(migrated.closes[0]).toEqual({
		month: '2026-11',
		cycle: { start: '2026-11-01', end: '2026-11-30' },
		basis: 'cash',
		status: 'closed',
		planned: 110000,
		actual: 120000,
		variance: -10000,
		varianceBps: -909,
		categories: [
			{
				category: 'groceries',
				planned: 60000,
				actual: 70000,
				variance: -10000,
				varianceBps: -1667,
				status: 'over',
				plannedSource: 'budget'
			}
		],
		subtotals: {
			cash: { planned: 110000, actual: 120000 },
			card: { planned: 0, actual: 0 },
			total: { planned: 110000, actual: 120000 }
		},
		note: null,
		openCommitments: 15000,
		warnings: [{ code: 'month_open' }]
	});
});

test('v1, v18 e v19 sobem até o topo e read/write/read fica byte a byte no documento v27', async () => {
	const fromV1 = migrateDocument(v1, sequentialIds());
	expect(fromV1.version).toBe(27);
	expect(fromV1.settings.split).toEqual({ general: 70, debts: 20, reserve: 10 });
	expect(fromV1.settings.safetyMargin).toBe(10000);
	expect(fromV1.settings.installments).toBe('block');
	expect(fromV1.accounts[0]?.type).toBe('checking');
	expect(fromV1.transactions.some((row) => row.id === 'mig-1' && row.type === 'card-expense')).toBe(true);
	expect(fromV1.transactions.find((row) => row.id === 'pag-ledger')?.invoiceReference).toBe('2026-01');
	expect(fromV1.transactions.find((row) => row.id === 'salario')?.category).toBe('salary');
	expect(fromV1.forecasts).toEqual([]);
	expect('historicoSimulacoes' in fromV1).toBe(false);

	const fromV18 = migrateDocument(v18, sequentialIds());
	expect(fromV18.version).toBe(27);
	expect(fromV18.forecasts).toEqual([
		{
			id: 'fc-1',
			name: 'Havan',
			amount: 11999,
			type: 'expense',
			frequency: 'monthly',
			date: '2027-01-10',
			category: 'debt',
			endsOn: '2027-02-10'
		}
	]);
	expect(fromV18.recurrings[0]?.statusByMonth).toEqual({ '2026-11': 'paid' });
	expect(fromV18.recurrings[0]?.paymentsByMonth).toEqual({ '2026-11': 'tx-exp' });
	expect(fromV18.transactions.find((row) => row.id === 'tx-old')?.type).toBe('card-expense');
	expect(fromV18.transactions.find((row) => row.id === 'tx-old')?.category).toBe('pharmacy');
	expect('historicoSimulacoes' in fromV18).toBe(false);
	expect(serializeDocument(fromV18).includes('historicoSimulacoes')).toBe(false);
	expect(serializeDocument(fromV18).includes('"forecasts"')).toBe(true);

		const fromV19 = migrateDocument(v19, sequentialIds());
		expect(fromV19.version).toBe(27);
		expect(fromV19.settings.installments).toBe('block');
		const fromV24 = migrateDocument(v24, sequentialIds());
		expect(fromV24.reserves).toEqual([{ targetMonths: 6, monthlyContribution: 0, updatedAt: '' }]);
	expect(fromV19.forecasts[0]?.frequency).toBe('monthly');

	for (const source of [v1, v18, v19]) {
		const { first, second, version } = await roundTrip(source, sequentialIds());
		expect(version).toBe(27);
		expect(first).toBe(second);
		expect(first.includes('historicoSimulacoes')).toBe(false);
		const parsed = JSON.parse(first) as { version: number };
		expect(Object.keys(parsed)).toEqual([...DOCUMENT_KEYS]);
	}

	expect(readFileSync(join(import.meta.dir, '../../docs/document-v27.md'), 'utf8')).toBe(renderDocumentMarkdown());
});
