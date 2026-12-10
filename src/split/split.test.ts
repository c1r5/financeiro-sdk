import { expect, test } from 'bun:test';
import { criarCartao, registrarGasto } from '../card/card';
import type { Account } from '../ledger/domain/account';
import { registrarLinha } from '../ledger/domain/record-entry';
import type { AccountBalance } from '../ledger/domain/balances';
import type { Forecast } from '../forecast/forecast';
import { criarRecorrente, marcarComoPaga } from '../recurring/recurring';
import {
	calcularDivisao,
	calcularEntradasProjetadas,
	calcularReservaAcumulada,
	calcularUsoDividas,
	projetarCustoDividas
} from './split';

test('a divisão guarda o resíduo em geral e a dívida usa o valor pago', () => {
	const createdAt = '2026-03-01T12:00:00.000Z';
	const split = { general: 70, debts: 20, reserve: 10 };
	const salary = criarRecorrente({
		id: 'salario',
		createdAt,
		name: 'Salário',
		category: 'salario',
		type: 'entrada',
		expectedAmount: 10001,
		dueDay: 5,
		startsOn: '2026-01-01',
		accountId: 'cc'
	});
	const daily: Forecast = {
		id: 'diario',
		name: 'Extra diário',
		amount: 99999,
		type: 'entrada',
		frequency: 'diario',
		weekdays: [1, 2, 3, 4, 5],
		date: '2026-03-01'
	};
	expect(
		calcularDivisao({
			recurrings: [salary],
			forecasts: [daily],
			month: 3,
			year: 2026,
			split
		})
	).toEqual({ totalIncome: 10001, general: 7001, debts: 2000, reserve: 1000 });

	const nubank = criarCartao({
		id: 'nubank',
		createdAt,
		name: 'Nubank',
		limit: 500000,
		closingDay: 10,
		dueDay: 20,
		color: '#3B82F6'
	});
	const annuityCard = criarCartao({
		id: 'anuidade-cartao',
		createdAt,
		name: 'Anuidade',
		limit: 100000,
		closingDay: 10,
		dueDay: 20,
		color: '#111111'
	});
	const invoice = registrarGasto({
		id: 'fatura',
		createdAt,
		card: nubank,
		date: '2026-03-05',
		description: 'Compra',
		amount: 5000,
		category: 'lazer'
	});
	const annuityExpense = registrarGasto({
		id: 'gasto-anuidade',
		createdAt,
		card: annuityCard,
		date: '2026-03-05',
		description: 'Anuidade',
		amount: 2000,
		category: 'divida'
	});
	const loan = criarRecorrente({
		id: 'emprestimo',
		createdAt,
		name: 'Empréstimo',
		category: 'divida',
		type: 'saida',
		expectedAmount: 4000,
		dueDay: 2,
		startsOn: '2026-01-01',
		accountId: 'cc'
	});
	const groceries = criarRecorrente({
		id: 'mercado',
		createdAt,
		name: 'Mercado',
		category: 'alimentacao',
		type: 'saida',
		expectedAmount: 9000,
		dueDay: 2,
		startsOn: '2026-01-01',
		accountId: 'cc'
	});
	const payment = registrarLinha({
		id: 'pagamento',
		createdAt,
		date: '2026-03-08',
		description: 'Consignado',
		type: 'saida',
		amount: 1500,
		category: 'divida',
		accountId: 'cc'
	});
	const payrollLoan = marcarComoPaga(
		criarRecorrente({
			id: 'consignado',
			createdAt,
			name: 'Consignado',
			category: 'divida',
			type: 'saida',
			expectedAmount: 9999,
			dueDay: 8,
			startsOn: '2026-01-01',
			accountId: 'cc'
		}),
		'2026-03',
		'pagamento'
	);
	const annuity = marcarComoPaga(
		criarRecorrente({
			id: 'anuidade',
			createdAt,
			name: 'Anuidade',
			category: 'divida',
			type: 'saida',
			expectedAmount: 2000,
			dueDay: 5,
			startsOn: '2026-01-01',
			accountId: 'cc',
			cardId: 'anuidade-cartao'
		}),
		'2026-03',
		'gasto-anuidade'
	);
	const fine = registrarLinha({
		id: 'multa',
		createdAt,
		date: '2026-03-04',
		description: 'Multa',
		type: 'saida',
		amount: 800,
		category: 'impostos',
		accountId: 'cc'
	});
	const iptu: Forecast = {
		id: 'iptu',
		name: 'IPTU',
		amount: 3000,
		type: 'saida',
		frequency: 'pontual',
		date: '2026-03-10',
		category: 'impostos'
	};
	const lunchDebt: Forecast = {
		id: 'almoco',
		name: 'Almoço',
		amount: 99999,
		type: 'saida',
		frequency: 'diario',
		weekdays: [1],
		date: '2026-03-01',
		category: 'divida'
	};

	const usage = calcularUsoDividas({
		recurrings: [loan, groceries, payrollLoan, annuity],
		transactions: [invoice, annuityExpense, payment, fine],
		forecasts: [iptu, lunchDebt],
		cards: [nubank, annuityCard],
		month: 3,
		year: 2026,
		today: '2026-03-01'
	});
	expect(usage.toPay.map((l) => l.description)).toEqual(['Empréstimo', 'IPTU', 'Fatura Nubank']);
	expect(usage.toPay.map((l) => l.date)).toEqual(['2026-03-02', '2026-03-10', '2026-03-20']);
	expect(usage.totalToPay).toBe(12000);
	expect(usage.paid.map((l) => [l.description, l.amount, l.date])).toEqual([
		['Multa', 800, '2026-03-04'],
		['Anuidade', 2000, '2026-03-05'],
		['Consignado', 1500, '2026-03-08']
	]);
	expect(usage.totalPaid).toBe(4300);
	expect(usage.toPay.some((l) => l.description === 'Fatura Anuidade')).toBe(false);
	expect(usage.paid.some((l) => l.id === 'txn:pagamento')).toBe(false);

	const incomeBase = criarRecorrente({
		id: 'renda',
		createdAt,
		name: 'Renda',
		category: 'salario',
		type: 'entrada',
		expectedAmount: 10000,
		dueDay: 5,
		startsOn: '2026-01-01',
		accountId: 'cc'
	});
	const installment = criarRecorrente({
		id: 'parcela',
		createdAt,
		name: 'Parcela',
		category: 'divida',
		type: 'saida',
		expectedAmount: 5000,
		dueDay: 10,
		startsOn: '2026-01-01',
		accountId: 'cc'
	});
	const cashPurchase: Forecast = {
		id: 'avista',
		name: 'À vista',
		amount: 500,
		type: 'saida',
		frequency: 'pontual',
		date: '2026-03-12',
		category: 'divida'
	};
	expect(
		projetarCustoDividas({
			recurrings: [incomeBase, installment],
			forecasts: [cashPurchase, lunchDebt],
			split,
			month: 3,
			year: 2026,
			horizons: [1, 3]
		})
	).toEqual([
		{ months: 1, debtCost: 5500, bucketAccumulated: 2000, excess: 3500 },
		{ months: 3, debtCost: 15500, bucketAccumulated: 6000, excess: 9500 }
	]);

	const reserve: Account = {
		id: 'reserva',
		type: 'poupanca',
		name: 'Reserva',
		description: '',
		openingBalance: 0,
		active: true,
		category: 'reserva',
		createdAt
	};
	const goal: Account = { ...reserve, id: 'objetivo', category: 'objetivo' };
	const checking: Account = { ...reserve, id: 'cc', type: 'corrente', category: undefined };
	const balances: AccountBalance[] = [
		{ account: reserve, balance: 7000 },
		{ account: goal, balance: 3000 },
		{ account: checking, balance: 10000 }
	];
	expect(calcularReservaAcumulada([reserve, goal, checking], balances)).toBe(7000);

	const freelanceEntry = registrarLinha({
		id: 'entrada',
		createdAt,
		date: '2026-03-05',
		description: 'Pix',
		type: 'entrada',
		amount: 2500,
		category: 'freelance',
		accountId: 'cc'
	});
	expect(calcularEntradasProjetadas([freelanceEntry, fine], 3, 2026)).toBe(2500);
});