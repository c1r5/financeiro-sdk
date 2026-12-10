export function sortEntries(transactions) {
    return [...transactions].sort((a, b) => {
        const dateOrder = a.date.localeCompare(b.date);
        if (dateOrder !== 0)
            return dateOrder;
        return a.createdAt.localeCompare(b.createdAt);
    });
}
//# sourceMappingURL=sort-entries.js.map