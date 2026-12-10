import { DomainError } from './error';
/** Magnitude monetária em centavos. A direção fica no tipo do lançamento. */
export class Money {
    magnitude;
    constructor(magnitude) {
        this.magnitude = magnitude;
    }
    static is_valid(amount) {
        return Number.isFinite(amount);
    }
    static from(amount) {
        if (!Money.is_valid(amount)) {
            throw new DomainError('invalid_amount');
        }
        return new Money(Math.abs(amount));
    }
    get value() {
        return this.magnitude;
    }
    equals(other) {
        return this.magnitude === other.value;
    }
}
//# sourceMappingURL=money.js.map