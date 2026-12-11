import { createCard, payInvoice, registerPurchase } from '../../card/card';
import { recordEntry } from '../../ledger/domain/record-entry';
import type { Transaction, TransactionCategory } from '../../ledger/domain/transaction';
import { createRecurring, markPaid, type Recurring } from '../../recurring/recurring';
import type { CoverageInput, CoverageStatus } from '../../reserve/coverage';
import type {
	CategoryAverage,
	EssentialCycle,
	EssentialMonthlyInput
} from '../../reserve/essential';

/**
 * Fixtures sintéticas da reserva. Não existe comando de CLI para cobertura, ao
 * contrário da faixa e do ciclo: os casos abaixo saem do corpo da issue #46 e
 * da RFC-012 do CLI, e fixam o comportamento que o cliente vai consumir.
 */

const CREATED_AT = '2026-09-01T09:00:00.000Z';

const CHECKING_ACCOUNT_ID = 'acc_checking';

const reserveCard = createCard({
	id: 'card_reserve',
	createdAt: CREATED_AT,
	name: 'Cartão',
	limit: 500000,
	closingDay: 20,
	dueDay: 25,
	color: '#3B82F6'
});

function expense(input: {
	id: string;
	date: string;
	amount: number;
	category: TransactionCategory;
	description?: string;
}): Transaction {
	return recordEntry({
		id: input.id,
		createdAt: CREATED_AT,
		date: input.date,
		description: input.description ?? input.id,
		type: 'expense',
		amount: input.amount,
		category: input.category,
		accountId: CHECKING_ACCOUNT_ID
	});
}

export interface EssentialScenario extends EssentialMonthlyInput {
	name: string;
	/** Oráculo do cenário, escrito a partir da issue, não calculado pelo código. */
	expected: {
		essentialMonthly: number;
		perCategory: CategoryAverage[];
		cycles: string[];
	};
}

/** Três ciclos fechados com essencial 230000, 240000 e 250000. */
export const threeCycles: EssentialScenario = {
	name: 'three-cycles',
	closedCycles: [
		{ start: '2026-09-05', end: '2026-10-04' },
		{ start: '2026-10-05', end: '2026-11-04' },
		{ start: '2026-11-05', end: '2026-12-04' }
	],
	transactions: [
		expense({ id: 'txn_sep_house', date: '2026-09-10', amount: 150000, category: 'housing' }),
		expense({ id: 'txn_sep_market', date: '2026-09-15', amount: 50000, category: 'groceries' }),
		expense({ id: 'txn_sep_bus', date: '2026-09-20', amount: 30000, category: 'transport' }),
		expense({ id: 'txn_oct_house', date: '2026-10-10', amount: 150000, category: 'housing' }),
		expense({ id: 'txn_oct_market', date: '2026-10-15', amount: 60000, category: 'groceries' }),
		expense({ id: 'txn_oct_bus', date: '2026-10-20', amount: 30000, category: 'transport' }),
		expense({ id: 'txn_nov_house', date: '2026-11-10', amount: 160000, category: 'housing' }),
		expense({ id: 'txn_nov_market', date: '2026-11-15', amount: 60000, category: 'groceries' }),
		expense({ id: 'txn_nov_bus', date: '2026-11-20', amount: 30000, category: 'transport' })
	],
	recurrings: [],
	forecasts: [],
	categories: [],
	basis: 'cash+card',
	expected: {
		essentialMonthly: 240000,
		perCategory: [
			{ category: 'housing', average: 153333 },
			{ category: 'utilities', average: 0 },
			{ category: 'groceries', average: 56667 },
			{ category: 'food', average: 0 },
			{ category: 'transport', average: 30000 },
			{ category: 'health', average: 0 },
			{ category: 'pharmacy', average: 0 },
			{ category: 'education', average: 0 }
		],
		cycles: ['2026-09-05..2026-10-04', '2026-10-05..2026-11-04', '2026-11-05..2026-12-04']
	}
};

/**
 * Recorrência paga com lançamento vinculado e um gasto genérico na mesma
 * categoria: a dedupe da faixa tem que contar o aluguel uma vez só, pelo valor
 * real (190000), e não pelo esperado (200000) nem duas vezes (390000).
 */
const paidRent: Recurring = markPaid(
	createRecurring({
		id: 'rec_rent',
		createdAt: CREATED_AT,
		name: 'Aluguel',
		category: 'housing',
		type: 'expense',
		expectedAmount: 200000,
		dueDay: 10,
		startsOn: '2026-01-01',
		accountId: CHECKING_ACCOUNT_ID
	}),
	'2026-11',
	'txn_rent_payment',
	'2026-11-10',
	190000,
	'2026-11-10'
);

export const recurringPayment: EssentialScenario = {
	name: 'recurring-payment',
	closedCycles: [{ start: '2026-11-05', end: '2026-12-04' }],
	transactions: [
		expense({
			id: 'txn_rent_payment',
			date: '2026-11-10',
			amount: 190000,
			category: 'housing',
			description: 'Aluguel pago'
		})
	],
	recurrings: [paidRent],
	forecasts: [],
	categories: [],
	basis: 'cash+card',
	expected: {
		essentialMonthly: 190000,
		perCategory: [
			{ category: 'housing', average: 190000 },
			{ category: 'utilities', average: 0 },
			{ category: 'groceries', average: 0 },
			{ category: 'food', average: 0 },
			{ category: 'transport', average: 0 },
			{ category: 'health', average: 0 },
			{ category: 'pharmacy', average: 0 },
			{ category: 'education', average: 0 }
		],
		cycles: ['2026-11-05..2026-12-04']
	}
};

/**
 * Compra no cartão dentro da janela de competência: `cash+card` (padrão da
 * RFC-012) conta pela data da compra, `cash` não conta. A fatura paga na mesma
 * janela não entra em nenhuma das duas bases.
 */
const cardPurchase = registerPurchase({
	id: 'txn_card_market',
	createdAt: CREATED_AT,
	card: reserveCard,
	date: '2026-11-20',
	description: 'Mercado no cartão',
	amount: 45000,
	category: 'groceries'
});

const invoicePayment = payInvoice({
	id: 'txn_invoice_payment',
	createdAt: CREATED_AT,
	card: reserveCard,
	accountId: CHECKING_ACCOUNT_ID,
	date: '2026-11-25',
	amount: 45000,
	invoiceReference: '2026-11'
});

const cardCycle: EssentialCycle = { start: '2026-11-05', end: '2026-12-04' };

export const cardBasis: EssentialScenario = {
	name: 'card-basis',
	closedCycles: [cardCycle],
	transactions: [cardPurchase, invoicePayment],
	recurrings: [],
	forecasts: [],
	categories: [],
	basis: 'cash+card',
	expected: {
		essentialMonthly: 45000,
		perCategory: [
			{ category: 'housing', average: 0 },
			{ category: 'utilities', average: 0 },
			{ category: 'groceries', average: 45000 },
			{ category: 'food', average: 0 },
			{ category: 'transport', average: 0 },
			{ category: 'health', average: 0 },
			{ category: 'pharmacy', average: 0 },
			{ category: 'education', average: 0 }
		],
		cycles: ['2026-11-05..2026-12-04']
	}
};

export const cashBasis: EssentialScenario = {
	name: 'cash-basis',
	closedCycles: [cardCycle],
	transactions: [cardPurchase, invoicePayment],
	recurrings: [],
	forecasts: [],
	categories: [],
	basis: 'cash',
	expected: {
		essentialMonthly: 0,
		perCategory: [
			{ category: 'housing', average: 0 },
			{ category: 'utilities', average: 0 },
			{ category: 'groceries', average: 0 },
			{ category: 'food', average: 0 },
			{ category: 'transport', average: 0 },
			{ category: 'health', average: 0 },
			{ category: 'pharmacy', average: 0 },
			{ category: 'education', average: 0 }
		],
		cycles: ['2026-11-05..2026-12-04']
	}
};

export const essentialScenarios: EssentialScenario[] = [
	threeCycles,
	recurringPayment,
	cardBasis,
	cashBasis
];

export interface CoverageCase {
	label: string;
	input: CoverageInput;
	expected: {
		months: number | null;
		percentOfTarget: number | null;
		gap: number | null;
		status: CoverageStatus;
	};
}

/** Tabela de cobertura da issue, com a base de 240000 dos três ciclos. */
export const coverageTable: CoverageCase[] = [
	{
		label: 'reserva igual à meta de três meses',
		input: { reserveBalance: 720000, essentialMonthly: 240000, targetMonths: 3 },
		expected: { months: 3, percentOfTarget: 100, gap: 0, status: 'met' }
	},
	{
		label: 'reserva acima da meta com gap negativo',
		input: { reserveBalance: 900000, essentialMonthly: 240000, targetMonths: 3 },
		expected: { months: 3.75, percentOfTarget: 125, gap: -180000, status: 'met' }
	},
	{
		label: 'reserva abaixo da meta',
		input: { reserveBalance: 300000, essentialMonthly: 240000, targetMonths: 3 },
		expected: { months: 1.25, percentOfTarget: 42, gap: 420000, status: 'below' }
	},
	{
		label: 'reserva nula não cobre nenhum mês',
		input: { reserveBalance: 0, essentialMonthly: 240000, targetMonths: 3 },
		expected: { months: 0, percentOfTarget: 0, gap: 720000, status: 'insufficient' }
	}
];

/** Sem base essencial não existe razão nem gap. */
export const noBasisInput: CoverageInput = {
	reserveBalance: 900000,
	essentialMonthly: 0,
	targetMonths: 3
};
