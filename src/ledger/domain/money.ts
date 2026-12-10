import { DomainError } from './error';

/** Magnitude monetária em centavos. A direção fica no tipo do lançamento. */
export class Money {
	private constructor(private readonly magnitude: number) {}

	static is_valid(amount: number): boolean {
		return Number.isFinite(amount);
	}

	static from(amount: number): Money {
		if (!Money.is_valid(amount)) {
			throw new DomainError('dinheiro_invalido');
		}
		return new Money(Math.abs(amount));
	}

	get value(): number {
		return this.magnitude;
	}

	equals(other: Money): boolean {
		return this.magnitude === other.value;
	}
}
