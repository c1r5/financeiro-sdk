const META = {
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
];
export const CATEGORIES = ORDER.map((value) => ({ value, ...META[value] }));
export function categoriesByFlow(flow) {
    return CATEGORIES.filter((category) => category.flow.includes(flow));
}
export function isDebt(category) {
    return category !== undefined && META[category]?.group === 'debt';
}
//# sourceMappingURL=catalog.js.map