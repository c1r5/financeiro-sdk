export function estadoDoUso(usedPercent) {
    if (usedPercent > 100)
        return 'red';
    if (usedPercent > 80)
        return 'yellow';
    return 'green';
}
export function estadoDoSaldo(_balanceCents) {
    return 'green';
}
//# sourceMappingURL=state.js.map