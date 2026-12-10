/** Conta de datas civis em UTC. O fuso local não entra no resultado. */
export function daysInMonth(year, month) {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
}
export function utcDate(year, month, day) {
    const date = new Date(Date.UTC(year, month - 1, day));
    const utcYear = date.getUTCFullYear();
    const utcMonth = String(date.getUTCMonth() + 1).padStart(2, '0');
    const utcDay = String(date.getUTCDate()).padStart(2, '0');
    return `${utcYear}-${utcMonth}-${utcDay}`;
}
export function parts(iso) {
    const [year, month, day] = iso.split('-').map(Number);
    return { year, month, day };
}
export function addDays(iso, days) {
    const { year, month, day } = parts(iso);
    return utcDate(year, month, day + days);
}
export function weekday(iso) {
    const { year, month, day } = parts(iso);
    return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}
/** `referencia` é `YYYY-MM`. Meses negativos usam a mesma divisão de `Math.floor`. */
export function advanceMonth(reference, months) {
    const [year, month] = reference.split('-').map(Number);
    const index = year * 12 + (month - 1) + months;
    const newYear = Math.floor(index / 12);
    const newMonth = index - newYear * 12;
    return `${newYear}-${String(newMonth + 1).padStart(2, '0')}`;
}
//# sourceMappingURL=calendar.js.map