import { assertKnownCategory } from '../categories/catalog';
import { CivilDate } from '../ledger/domain/civil-date';
import { DomainError } from '../ledger/domain/error';
import { Money } from '../ledger/domain/money';
import { pendingInMonth } from './recurring';
/**
 * Dia de vencimento é um dia civil: só inteiro de 1 a 31 vira data. Zero,
 * negativo, acima de 31 ou fracionário nunca formam ocorrência, então a
 * entrada externa é recusada aqui em vez de virar recorrência silenciosamente
 * sem data.
 */
function knownDueDay(day) {
    if (!Number.isInteger(day) || day < 1 || day > 31) {
        throw new DomainError('invalid_civil_date');
    }
    return day;
}
/**
 * Reajuste de recorrência. Muda só o que veio em `changes` e nunca toca nos
 * mapas de pagamento: mês já `paid` guarda o valor pago da época, e a
 * expectativa nova vale para os meses ainda em aberto. `endsOn: null` remove o
 * fim de vigência; `undefined` não mexe. Não consulta `active`: remover não
 * apaga o registro, e editar o nome de uma recorrência removida continua sendo
 * uma correção de dados, não uma reativação.
 */
export function editRecurring(recurring, changes) {
    const next = { ...recurring };
    let changed = false;
    if (changes.name !== undefined && changes.name !== recurring.name) {
        next.name = changes.name;
        changed = true;
    }
    if (changes.expectedAmount !== undefined) {
        const expectedAmount = Money.from(changes.expectedAmount).value;
        if (expectedAmount !== recurring.expectedAmount) {
            next.expectedAmount = expectedAmount;
            changed = true;
        }
    }
    if (changes.category !== undefined) {
        const category = assertKnownCategory(changes.category);
        if (category !== recurring.category) {
            next.category = category;
            changed = true;
        }
    }
    if (changes.dueDay !== undefined) {
        const dueDay = knownDueDay(changes.dueDay);
        if (dueDay !== recurring.dueDay) {
            next.dueDay = dueDay;
            changed = true;
        }
    }
    if (changes.endsOn === null) {
        if (recurring.endsOn !== undefined) {
            delete next.endsOn;
            changed = true;
        }
    }
    else if (changes.endsOn !== undefined) {
        const endsOn = CivilDate.from(changes.endsOn).value;
        if (endsOn !== recurring.endsOn) {
            next.endsOn = endsOn;
            changed = true;
        }
    }
    return changed ? next : recurring;
}
/**
 * Remoção lógica: `active: false` e `removedAt` com a data de `asOf`. O
 * histórico fica inteiro (`statusByMonth`, `paymentsByMonth` e os mapas da data
 * e do valor efetivamente pagos). `pendingInCurrentMonth` avisa o cliente quando
 * o mês de `asOf` tem ocorrência em aberto, para ele pedir confirmação. Remover
 * de novo é no-op: preserva o `removedAt` original e não há pendência a avisar.
 */
export function removeRecurring(recurring, options) {
    const asOf = CivilDate.from(options.asOf).value;
    const monthRef = asOf.slice(0, 7);
    if (!recurring.active)
        return { recurring, pendingInCurrentMonth: false };
    return {
        recurring: { ...recurring, active: false, removedAt: asOf },
        pendingInCurrentMonth: pendingInMonth([recurring], monthRef).length > 0
    };
}
//# sourceMappingURL=edit.js.map