export function usageState(usedPercent) {
    if (usedPercent > 100)
        return 'red';
    if (usedPercent > 80)
        return 'yellow';
    return 'green';
}
//# sourceMappingURL=state.js.map