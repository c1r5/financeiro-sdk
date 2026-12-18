import { advanceMonth } from '../calendar';
import { rolloverSweepAmount } from './sweep';
/** Limite de ciclos que o envelope percorre para trás a partir do ciclo consultado. */
export const ROLLOVER_WINDOW_MONTHS = 60;
/**
 * Envelope da categoria no mês `asOfMonth`. O `cap` limita o carry que entra no
 * mês seguinte, não a soma acumulada: a sobra de um mês nunca abre o próximo com
 * mais que o `cap`, e o estouro passa adiante até o piso `-baseCeiling` no modo
 * `full`. `cap: 0` desliga a sobra sem desligar o estouro de `full`.
 *
 * A janela começa no primeiro mês de `history` (ou no próprio `asOfMonth`, se
 * ele vier antes), e esse mês abre com carry zero. Todo mês anterior a
 * `startMonth` também abre com zero, o que cobre `startMonth` no futuro em
 * relação ao mês consultado. Mês sem linha em `history` entra com gasto e
 * comprometido zero, sem quebrar a cadeia; por isso `asOfMonth` ausente devolve
 * um mês zerado encadeado depois do último mês presente.
 */
export function rolloverBalance(input) {
    const firstHistory = input.history[0]?.month;
    const windowStart = firstHistory === undefined || firstHistory > input.asOfMonth ? input.asOfMonth : firstHistory;
    const steps = walk(input, windowStart);
    const last = steps[steps.length - 1];
    return { carryIn: last.carryIn, available: last.available, carryOut: last.carryOut };
}
/**
 * Primeiro ciclo que o envelope percorre: `startMonth` quando cabe na janela de
 * `ROLLOVER_WINDOW_MONTHS` ciclos até `asOfMonth`, o próprio `asOfMonth` quando
 * `startMonth` ainda está no futuro, ou o início da janela com `truncated`.
 */
export function rolloverWindowStart(startMonth, asOfMonth) {
    if (startMonth >= asOfMonth)
        return { startMonth: asOfMonth, truncated: false };
    const earliest = advanceMonth(asOfMonth, -(ROLLOVER_WINDOW_MONTHS - 1));
    if (startMonth < earliest)
        return { startMonth: earliest, truncated: true };
    return { startMonth, truncated: false };
}
/**
 * Envelope do ciclo `asOfMonth` pela regra da RFC-009. Percorre a janela a
 * partir de `rolloverWindowStart`, tratando mês sem linha como gasto zero, e
 * desconta do `carryOut` de cada mês o que já foi varrido para a reserva. O
 * `sweepable` é a sobra positiva que ainda pode ser varrida.
 */
export function rolloverEnvelope(input) {
    const window = rolloverWindowStart(input.startMonth, input.asOfMonth);
    const steps = walk(input, window.startMonth);
    const last = steps[steps.length - 1];
    const warnings = [];
    if (last.capped)
        warnings.push('carry_capped');
    if (last.floored)
        warnings.push('carry_floored');
    if (window.truncated)
        warnings.push('rollover_window_truncated');
    return {
        month: last.month,
        base: input.baseCeiling,
        cap: input.cap ?? input.baseCeiling,
        carryIn: last.carryIn,
        available: last.available,
        carryOut: last.carryOut,
        sweepable: rolloverSweepAmount(last.carryOut),
        warnings
    };
}
function walk(input, windowStart) {
    const cap = input.cap ?? input.baseCeiling;
    const byMonth = new Map();
    for (const row of input.history)
        byMonth.set(row.month, row);
    const sweptByMonth = new Map();
    for (const sweep of input.sweeps ?? []) {
        sweptByMonth.set(sweep.month, (sweptByMonth.get(sweep.month) ?? 0) + sweep.amount);
    }
    let previous = 0;
    const steps = [];
    for (let month = windowStart; month <= input.asOfMonth; month = advanceMonth(month, 1)) {
        const row = byMonth.get(month);
        const opening = month === windowStart || month < input.startMonth;
        let carryIn = 0;
        let capped = false;
        let floored = false;
        if (!opening) {
            if (input.mode === 'surplus') {
                carryIn = Math.min(cap, Math.max(0, previous));
                capped = carryIn > 0 && previous > cap;
            }
            else if (input.mode === 'full') {
                const low = -input.baseCeiling;
                carryIn = Math.min(cap, Math.max(low, previous));
                capped = carryIn > 0 && previous > cap;
                floored = previous < low;
            }
        }
        const available = input.baseCeiling + carryIn;
        const remaining = available - (row?.spent ?? 0) - (row?.committed ?? 0);
        let carryOut = input.mode === 'none' ? 0 : input.mode === 'surplus' ? Math.max(0, remaining) : remaining;
        carryOut -= sweptByMonth.get(month) ?? 0;
        steps.push({ month, carryIn, available, carryOut, capped, floored });
        previous = carryOut;
    }
    return steps;
}
//# sourceMappingURL=balance.js.map