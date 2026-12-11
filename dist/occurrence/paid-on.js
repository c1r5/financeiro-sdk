import { CivilDate } from '../ledger/domain/civil-date';
import { DomainError } from '../ledger/domain/error';
/** ISO civil, não depois de `today`, não antes de `notBefore`. Depois de `endsOn` vale. */
export function paidOnDate(paidOn, today, notBefore) {
    const on = CivilDate.from(paidOn).value;
    CivilDate.from(today);
    if (on > today || on < notBefore)
        throw new DomainError('invalid_civil_date');
    return on;
}
//# sourceMappingURL=paid-on.js.map