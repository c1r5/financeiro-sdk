import { monthsBetween } from '../calendar';
import { DomainError } from '../ledger/domain/error';
import { Money } from '../ledger/domain/money';
export function fundAccrual(input) {
    let funded = 0;
    for (const movement of input.movements) {
        if (movement.date > input.asOf)
            continue;
        funded += signed(movement);
    }
    const remaining = input.target - funded;
    const monthsLeft = countMonthsLeft(input.asOf, input.due);
    const monthlySuggestion = monthsLeft === 0 ? 0 : Math.ceil(Math.max(0, remaining) / monthsLeft);
    return { funded, remaining, monthlySuggestion, monthsLeft };
}
/**
 * Gasto do fundo: devolve um fundo novo com o movimento anexado, sem tocar no
 * recebido. O gasto é dado do cliente, então não gera lançamento nem entra na
 * faixa; `collectRealized` continua sendo a única regra de gasto.
 */
export function fundAccrue(fund, amount, date, movementId, note) {
    if (!Money.isValid(amount) || amount <= 0)
        throw new DomainError('invalid_amount');
    const movement = {
        id: movementId,
        date,
        amount: Money.from(amount).value,
        kind: 'accrue',
        ...(note !== undefined ? { note } : {})
    };
    return { fund: { ...fund, movements: [...fund.movements, movement] }, movement };
}
export function fundSpend(fund, amount, date, movementId = '', note, transactionId) {
    // `Money.from` normaliza a magnitude, então o sinal é conferido antes: o
    // gasto chega positivo e zero ou negativo não é gasto.
    if (!Money.isValid(amount) || amount <= 0)
        throw new DomainError('invalid_amount');
    const movement = {
        id: movementId,
        date,
        amount: Money.from(amount).value,
        kind: 'spend',
        ...(note !== undefined ? { note } : {}),
        ...(transactionId !== undefined ? { transactionId } : {})
    };
    return { fund: { ...fund, movements: [...fund.movements, movement] }, movement };
}
/**
 * Dica, não bloqueio: o fundo e a recorrência podem planejar o mesmo gasto duas
 * vezes. Compara com as recorrências ativas da mesma categoria, sem diferenciar
 * caixa e sem depender de locale.
 */
export function possibleDuplicate(name, category, activeRecurrings) {
    const wantedName = normalize(name);
    const wantedCategory = normalize(category);
    return activeRecurrings.some((recurring) => recurring.active &&
        normalize(recurring.category) === wantedCategory &&
        normalize(recurring.name) === wantedName);
}
/** `trim`, minúsculas e espaços colapsados. */
function normalize(value) {
    return value.trim().toLowerCase().replace(/\s+/g, ' ');
}
/** Sinal do movimento: com `kind`, a direção vem dele; sem, o próprio `amount`. */
function signed(movement) {
    if (movement.kind === 'spend')
        return -Math.abs(movement.amount);
    if (movement.kind === 'accrue' || movement.kind === 'deposit')
        return Math.abs(movement.amount);
    if (movement.kind === 'adjust')
        return movement.amount;
    return movement.amount;
}
export function fundStatus(fund, asOf) {
    const movements = fund.movements.filter((movement) => movement.date <= asOf);
    const funded = movements
        .filter((movement) => {
        if (movement.kind === 'adjust')
            return movement.amount > 0;
        return movement.kind === 'accrue' || movement.kind === 'deposit';
    })
        .reduce((total, movement) => total + Math.abs(movement.amount), 0);
    const spent = movements
        .filter((movement) => {
        if (movement.kind === 'adjust')
            return movement.amount < 0;
        return movement.kind === 'spend';
    })
        .reduce((total, movement) => total + Math.abs(movement.amount), 0);
    const balance = funded - spent;
    const remaining = Math.max(0, fund.target - balance);
    const overdue = fund.due < asOf;
    const hasContributionThisMonth = movements.some((movement) => (movement.kind === 'accrue' || movement.kind === 'deposit' || movement.kind === 'adjust') &&
        movement.amount > 0 &&
        movement.date.slice(0, 7) === asOf.slice(0, 7));
    const monthsLeft = overdue
        ? 1
        : Math.max(1, countMonthsLeft(asOf, fund.due) - (hasContributionThisMonth ? 1 : 0));
    const monthlyNeeded = remaining > 0 ? Math.ceil(remaining / monthsLeft) : 0;
    const status = balance < 0 ? 'overspent' : balance >= fund.target ? 'met' : overdue ? 'overdue' : 'funding';
    const warnings = status === 'overspent' ? ['fund_overspent'] : [];
    const progressBps = fund.target > 0 ? Math.round((balance * 10000) / fund.target) : 0;
    return {
        funded,
        spent,
        balance,
        remaining,
        monthsLeft,
        monthlyNeeded,
        progressBps,
        status,
        warnings
    };
}
/**
 * Meses civis de `asOf` até `due`, incluindo os dois extremos: `2026-12` a
 * `2027-01` dá 2. `monthsBetween` já é inclusiva nas duas pontas, então a
 * contagem local só zera o vencimento no passado; a comparação é pela data
 * inteira porque o mesmo mês pode já ter passado.
 */
function countMonthsLeft(asOf, due) {
    if (due < asOf)
        return 0;
    return monthsBetween(asOf.slice(0, 7), due.slice(0, 7)).length;
}
//# sourceMappingURL=fund.js.map