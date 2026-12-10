import { DomainError } from './error';

const FORMAT = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Data de calendário, sem hora, no formato YYYY-MM-DD. */
export class CivilDate {
	private constructor(private readonly iso: string) {}

	static is_valid(iso: string): boolean {
		const match = FORMAT.exec(iso);
		if (!match) return false;
		const year = Number(match[1]);
		const month = Number(match[2]);
		const day = Number(match[3]);
		const date = new Date(Date.UTC(year, month - 1, day));
		return (
			date.getUTCFullYear() === year &&
			date.getUTCMonth() === month - 1 &&
			date.getUTCDate() === day
		);
	}

	static from(iso: string): CivilDate {
		if (!CivilDate.is_valid(iso)) {
			throw new DomainError('data_civil_invalida');
		}
		return new CivilDate(iso);
	}

	get value(): string {
		return this.iso;
	}

	equals(other: CivilDate): boolean {
		return this.iso === other.value;
	}

	/** Comparação lexicográfica, válida porque o formato é YYYY-MM-DD. */
	naoPosteriorA(limit: CivilDate): boolean {
		return this.iso <= limit.value;
	}
}
