import { daysInMonth } from '../calendar';
import { withinWindow } from '../occurrence/window';
/** O dia existe no mês civil; dia 0 ou negativo nunca existe. */
export function dayExistsInMonth(year, month, day) {
    return day >= 1 && day <= daysInMonth(year, month);
}
/**
 * Data da ocorrência em `monthRef`, ou `null` quando o dia não existe no mês
 * ou a data fica fora da vigência de `occurrence/window`.
 */
export function occurrenceDate(recurring, monthRef) {
    const [year, month] = monthRef.split('-').map(Number);
    if (!dayExistsInMonth(year, month, recurring.dueDay))
        return null;
    const date = `${monthRef}-${String(recurring.dueDay).padStart(2, '0')}`;
    if (!withinWindow(date, recurring.startsOn, recurring.endsOn))
        return null;
    return date;
}
/** A recorrência tem ocorrência válida no mês, isto é, `occurrenceDate` não é `null`. */
export function appliesInMonth(recurring, monthRef) {
    return occurrenceDate(recurring, monthRef) !== null;
}
//# sourceMappingURL=occurrence.js.map