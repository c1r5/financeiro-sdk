import { DomainError } from '../ledger/domain/error';

export type CategoryFlow = 'income' | 'expense';

export interface Category {
	value: string;
	flow: CategoryFlow[];
	group?: 'debt';
	builtin: boolean;
}

const RESERVED = new Set([
	'transfer',
	'credit-card',
	'savings',
	'investment',
	'salary',
	'debt',
	'taxes',
	'other'
]);

const META: Record<string, Omit<Category, 'value' | 'builtin'>> = {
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

const ORDER = [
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
] as const;

/** As 20 categorias embutidas. Fixture de migração; o catálogo em uso é dado. */
export const CATEGORIES: Category[] = ORDER.map((value) => ({
	value,
	builtin: true,
	...META[value]
}));

export function listCategories(catalog: Category[]): Category[] {
	return catalog.map(copyCategory);
}

export function addCategory(
	catalog: Category[],
	input: { value: string; flow: CategoryFlow[] }
): Category[] {
	assertUsableName(input.value, catalog);
	return [...catalog, { value: input.value, flow: [...input.flow], builtin: false }];
}

export function renameCategory(
	catalog: Category[],
	from: string,
	to: string
): { catalog: Category[]; rename: { from: string; to: string } } {
	const current = findCategory(catalog, from);
	if (current.builtin) throw new DomainError('category_in_use');
	assertUsableName(to, catalog);
	return {
		catalog: catalog.map((category) =>
			category.value === from ? { ...copyCategory(category), value: to } : copyCategory(category)
		),
		rename: { from, to }
	};
}

export function removeCategory(
	catalog: Category[],
	value: string,
	usage: { transactions: number; recurrings: number; forecasts: number; budgets: number }
): Category[] {
	const current = findCategory(catalog, value);
	if (current.builtin) throw new DomainError('category_in_use');
	if (usage.transactions > 0 || usage.recurrings > 0 || usage.forecasts > 0 || usage.budgets > 0) {
		throw new DomainError('category_in_use');
	}
	return catalog.filter((category) => category.value !== value).map(copyCategory);
}

export function categoriesByFlow(flow: CategoryFlow, catalog: Category[] = CATEGORIES): Category[] {
	return catalog.filter((category) => category.flow.includes(flow)).map(copyCategory);
}

/**
 * Confere uma categoria vinda de fora (JSON importado, cliente) contra o
 * catálogo recebido. Sem catálogo, vale a fixture das 20 embutidas.
 */
export function assertKnownCategory(value: string, catalog: Category[] = CATEGORIES): string {
	const known = catalog.some((category) => category.value === value);
	if (!known) throw new DomainError('unknown_category');
	return value;
}

export function isDebt(category: string | undefined, catalog: Category[] = CATEGORIES): boolean {
	if (category === undefined) return false;
	return catalog.some((candidate) => candidate.value === category && candidate.group === 'debt');
}

function findCategory(catalog: Category[], value: string): Category {
	const current = catalog.find((category) => category.value === value);
	if (current === undefined) throw new DomainError('unknown_category');
	return current;
}

function assertUsableName(value: string, catalog: Category[]): void {
	if (value.length === 0 || RESERVED.has(value) || catalog.some((category) => category.value === value)) {
		throw new DomainError('invalid_category');
	}
}

function copyCategory(category: Category): Category {
	const copy: Category = { value: category.value, flow: [...category.flow], builtin: category.builtin };
	if (category.group !== undefined) copy.group = category.group;
	return copy;
}
