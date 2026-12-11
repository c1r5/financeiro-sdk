import { monthsBetween } from '../calendar';
import { DomainError } from '../ledger/domain/error';
import { Money } from '../ledger/domain/money';
/**
 * Provisão do fundo em `asOf`, derivada dos movimentos. `funded` soma o que
 * entrou e subtrai o que saiu; `remaining` pode ficar negativo quando o gasto
 * passou do aporte, para o estouro não sumir.
 *
 * A contagem começa em `asOf`: o aporte olha os meses que ainda restam, não os
 * já passados. `start` entra na entrada porque o cliente o exibe, mas não pesa
 * na conta.
 *
 * Movimento pode chegar das duas formas: com `kind`, onde o valor é magnitude,
 * como no `Money`; ou só com data e valor já sinalizado, onde o gasto é
 * negativo. A segunda forma aceita os movimentos do fundo sem remapear.
 */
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
export function fundSpend(fund, amount, date) {
    // `Money.from` normaliza a magnitude, então o sinal é conferido antes: o
    // gasto chega positivo e zero ou negativo não é gasto.
    if (!Money.isValid(amount) || amount <= 0)
        throw new DomainError('invalid_amount');
    const movement = { date, amount: Money.from(amount).value, kind: 'spend' };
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
    if (movement.kind === 'deposit')
        return Math.abs(movement.amount);
    return movement.amount;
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