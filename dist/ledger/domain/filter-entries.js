export function filterByMonth(transactions, month, year) {
    const monthStr = String(month).padStart(2, '0');
    const prefix = `${year}-${monthStr}`;
    return transactions.filter((t) => t.date.startsWith(prefix));
}
export function filterByType(transactions, type) {
    return transactions.filter((t) => t.type === type);
}
export function searchEntries(transactions, search) {
    const searchLower = search.toLowerCase();
    return transactions.filter((t) => t.description.toLowerCase().includes(searchLower) ||
        t.category.toLowerCase().includes(searchLower));
}
//# sourceMappingURL=filter-entries.js.map