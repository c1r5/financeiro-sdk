import { DomainError } from '../ledger/domain/error';
/** Teto de meses da simulação, o mesmo horizonte que o ciclo usa para a renda. */
const DEFAULT_MAX_MONTHS = 600;
/**
 * Simula a quitação mês a mês. `monthlySurplus` é o valor extra acima da soma
 * dos mínimos, como `--extra` na RFC-011: o orçamento do mês é
 * `soma(minimumPayment) + monthlySurplus`, e não o orçamento total.
 *
 * Cada mês cobra juros inteiros (`Math.floor`), paga o mínimo de cada dívida
 * aberta e joga a sobra na primeira da ordem até acabar. A ordem é recalculada
 * no início de cada mês, com os saldos já corrigidos pelos juros; a devolvida
 * em `order` é a do mês 1, com os saldos iniciais.
 *
 * A sobra não transborda para o mês seguinte: quando todas as dívidas fecham,
 * o que resta do orçamento fica parado. Dívida que não fecha dentro de
 * `maxMonths` (padrão 600) devolve `payoffMonth: null`; um mês em que nada é
 * pago e nenhuma dívida zera também é `null`, porque o estado se repete.
 * A saída acrescenta baseline de mínimos fixos, juros e mês de quitação por
 * dívida, IDs não reparáveis e agenda de pagamentos relativa por mês.
 */
export function simulatePayoff(input) {
    const { debts, monthlySurplus, strategy } = input;
    if (!Number.isFinite(monthlySurplus) || monthlySurplus < 0) {
        throw new DomainError('invalid_amount');
    }
    const activeDebts = debts.filter((debt) => debt.active !== false);
    if (activeDebts.length === 0) {
        return {
            order: [],
            totalInterest: 0,
            payoffMonth: 0,
            months: [],
            debts: [],
            baseline: { months: 0, payoffMonth: 0, totalInterest: 0 },
            notRepayable: [],
            schedule: []
        };
    }
    const maxMonths = input.maxMonths ?? DEFAULT_MAX_MONTHS;
    const baseline = baselinePlan(activeDebts);
    const budget = activeDebts.reduce((total, debt) => total + debt.minimumPayment, 0) + monthlySurplus;
    const byId = new Map(activeDebts.map((debt) => [debt.id, debt]));
    const balances = new Map(activeDebts.map((debt) => [debt.id, debt.balance]));
    const months = [];
    const interestByDebt = new Map(activeDebts.map((debt) => [debt.id, 0]));
    const payoffByDebt = new Map(activeDebts.map((debt) => [debt.id, debt.balance <= 0 ? 0 : null]));
    let totalInterest = 0;
    let payoffMonth = null;
    for (let month = 1; month <= maxMonths; month++) {
        let interest = 0;
        for (const debt of activeDebts) {
            const balance = balances.get(debt.id) ?? 0;
            if (balance <= 0)
                continue;
            const charged = Math.floor((balance * debt.monthlyRateBps) / 10000);
            interest += charged;
            interestByDebt.set(debt.id, (interestByDebt.get(debt.id) ?? 0) + charged);
            balances.set(debt.id, balance + charged);
        }
        const open = activeDebts
            .filter((debt) => (balances.get(debt.id) ?? 0) > 0)
            .map((debt) => ({ ...debt, balance: balances.get(debt.id) ?? 0 }));
        const order = priority(open, strategy);
        const paid = {};
        const closed = new Set();
        const pay = (id, amount) => {
            const balance = balances.get(id) ?? 0;
            const applied = Math.min(amount, balance);
            if (applied <= 0)
                return 0;
            const rest = balance - applied;
            balances.set(id, rest);
            paid[id] = (paid[id] ?? 0) + applied;
            if (rest === 0) {
                closed.add(id);
                if (payoffByDebt.get(id) === null)
                    payoffByDebt.set(id, month);
            }
            return applied;
        };
        let spent = 0;
        for (const id of order)
            spent += pay(id, byId.get(id)?.minimumPayment ?? 0);
        let remaining = budget - spent;
        for (const id of order) {
            if (remaining <= 0)
                break;
            remaining -= pay(id, remaining);
        }
        months.push({
            month,
            balances: Object.fromEntries(activeDebts.map((debt) => [debt.id, balances.get(debt.id) ?? 0])),
            interest,
            paid
        });
        totalInterest += interest;
        if (activeDebts.every((debt) => (balances.get(debt.id) ?? 0) === 0)) {
            payoffMonth = month;
            break;
        }
        // O guard olha tudo o que foi pago, não só os mínimos: com mínimo zero o
        // orçamento vem inteiro da sobra, e um mês que amortizou não se repete.
        const applied = Object.values(paid).reduce((total, amount) => total + amount, 0);
        // Sem pagamento e sem dívida zerada, o mês seguinte seria idêntico.
        if (applied === 0 && closed.size === 0)
            break;
    }
    const order = priority(activeDebts, strategy);
    return {
        order,
        totalInterest,
        payoffMonth,
        months,
        debts: activeDebts.map((debt) => ({
            id: debt.id,
            interestPaid: interestByDebt.get(debt.id) ?? 0,
            payoffMonth: payoffByDebt.get(debt.id) ?? null
        })),
        baseline,
        notRepayable: activeDebts
            .filter((debt) => payoffByDebt.get(debt.id) === null && (balances.get(debt.id) ?? 0) > 0)
            .map((debt) => debt.id),
        schedule: months.map((month) => ({
            month: month.month,
            payments: month.paid,
            balances: month.balances
        }))
    };
}
function baselinePlan(debts) {
    const balances = new Map(debts.map((debt) => [debt.id, debt.balance]));
    let totalInterest = 0;
    let payoffMonth = null;
    let months = 0;
    for (let month = 1; month <= DEFAULT_MAX_MONTHS; month++) {
        let paid = 0;
        for (const debt of debts) {
            const balance = balances.get(debt.id) ?? 0;
            if (balance <= 0)
                continue;
            const interest = Math.floor((balance * debt.monthlyRateBps) / 10000);
            totalInterest += interest;
            const afterInterest = balance + interest;
            const payment = Math.min(debt.minimumPayment, afterInterest);
            balances.set(debt.id, afterInterest - payment);
            paid += payment;
        }
        months = month;
        if (debts.every((debt) => (balances.get(debt.id) ?? 0) === 0)) {
            payoffMonth = month;
            break;
        }
        if (paid === 0)
            break;
    }
    return { months, payoffMonth, totalInterest };
}
function priority(debts, strategy) {
    const compare = strategy === 'avalanche' ? byAvalanche : bySnowball;
    return [...debts].sort(compare).map((debt) => debt.id);
}
/** Maior taxa primeiro; empate pelo maior saldo, depois pelo `id`. */
function byAvalanche(left, right) {
    if (left.monthlyRateBps !== right.monthlyRateBps) {
        return right.monthlyRateBps - left.monthlyRateBps;
    }
    if (left.balance !== right.balance)
        return right.balance - left.balance;
    return compareId(left.id, right.id);
}
/** Menor saldo primeiro; empate pela maior taxa, depois pelo `id`. */
function bySnowball(left, right) {
    if (left.balance !== right.balance)
        return left.balance - right.balance;
    if (left.monthlyRateBps !== right.monthlyRateBps) {
        return right.monthlyRateBps - left.monthlyRateBps;
    }
    return compareId(left.id, right.id);
}
function compareId(left, right) {
    if (left < right)
        return -1;
    if (left > right)
        return 1;
    return 0;
}
//# sourceMappingURL=plan.js.map