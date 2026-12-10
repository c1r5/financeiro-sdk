import { CivilDate } from '../ledger/domain/civil-date';
import { DomainError } from '../ledger/domain/error';
import { Money } from '../ledger/domain/money';
/**
 * `paidOn` é a data efetiva do pagamento, não a de vencimento. Precisa ser uma
 * data civil real, não pode estar no futuro em relação a `today` e não pode
 * anteceder `notBefore` (o começo da vigência). Ultrapassar o fim da vigência é
 * permitido: pagamento atrasado existe.
 */
export function validPaidOn(paidOn, today, notBefore) {
    if (!CivilDate.isValid(paidOn))
        throw new DomainError('invalid_civil_date');
    const paid = CivilDate.from(paidOn);
    if (!paid.notAfter(CivilDate.from(today)))
        throw new DomainError('invalid_civil_date');
    if (paid.value < notBefore)
        throw new DomainError('invalid_civil_date');
    return paid.value;
}
/** Valor pago como magnitude, pela mesma regra do `expectedAmount`. */
export function paidAmount(amount) {
    return Money.from(amount).value;
}
/**
 * Mapa de ocorrência sem `key`. O mapa que esvazia vira `undefined`, para o
 * shape voltar ao de uma ocorrência nunca paga.
 */
export function withoutEntry(map, key) {
    if (!map)
        return undefined;
    const next = { ...map };
    delete next[key];
    return Object.keys(next).length > 0 ? next : undefined;
}
//# sourceMappingURL=payment.js.map