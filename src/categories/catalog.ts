import type { TransactionCategory } from '../ledger/domain/transaction';

export type CategoryFlow = 'income' | 'expense';

export interface Category {
	value: TransactionCategory;
	flow: CategoryFlow[];
	group?: 'debt';
}

const META: Record<TransactionCategory, Omit<Category, 'value'>> = {
	salary: { flow: ['income'] },
	freelance: { flow: ['income'] },
	earnings: { flow: ['income'] },
	food: { flow: ['expense'] },
	groceries: { flow: ['expense'] },
	pharmacy: { flow: ['expense'] },
	health: { flow: ['expense'] },
	transport: { flow: ['expense'] },
	housing: { flow: ['expense'] },
	utilities: { flow: ['expense'] },
	subscriptions: { flow: ['expense'] },
	leisure: { flow: ['expense'] },
	education: { flow: ['expense'] },
	investment: { flow: ['expense'] },
	savings: { flow: ['expense'] },
	debt: { flow: ['expense'], group: 'debt' },
	taxes: { flow: ['expense'], group: 'debt' },
	other: { flow: ['income', 'expense'] },
	transfer: { flow: [] },
	'credit-card': { flow: [] }
};

const ORDER: TransactionCategory[] = [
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
];

export const CATEGORIES: Category[] = ORDER.map((value) => ({ value, ...META[value] }));

export function categoriesByFlow(flow: CategoryFlow): Category[] {
	return CATEGORIES.filter((category) => category.flow.includes(flow));
}

export function isDebt(category: TransactionCategory | undefined): boolean {
	return category !== undefined && META[category]?.group === 'debt';
}
