import { DomainError } from './error';
const FORMAT = /^(\d{4})-(\d{2})-(\d{2})$/;
/** Data de calendário, sem hora, no formato YYYY-MM-DD. */
export class CivilDate {
    iso;
    constructor(iso) {
        this.iso = iso;
    }
    static is_valid(iso) {
        const match = FORMAT.exec(iso);
        if (!match)
            return false;
        const year = Number(match[1]);
        const month = Number(match[2]);
        const day = Number(match[3]);
        const date = new Date(Date.UTC(year, month - 1, day));
        return (date.getUTCFullYear() === year &&
            date.getUTCMonth() === month - 1 &&
            date.getUTCDate() === day);
    }
    static from(iso) {
        if (!CivilDate.is_valid(iso)) {
            throw new DomainError('invalid_civil_date');
        }
        return new CivilDate(iso);
    }
    get value() {
        return this.iso;
    }
    equals(other) {
        return this.iso === other.value;
    }
    /** Comparação lexicográfica, válida porque o formato é YYYY-MM-DD. */
    naoPosteriorA(limit) {
        return this.iso <= limit.value;
    }
}
//# sourceMappingURL=civil-date.js.map