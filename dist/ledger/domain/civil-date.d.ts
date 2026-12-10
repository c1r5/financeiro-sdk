/** Data de calendário, sem hora, no formato YYYY-MM-DD. */
export declare class CivilDate {
    private readonly iso;
    private constructor();
    static isValid(iso: string): boolean;
    static from(iso: string): CivilDate;
    get value(): string;
    equals(other: CivilDate): boolean;
    /** Comparação lexicográfica, válida porque o formato é YYYY-MM-DD. */
    notAfter(limit: CivilDate): boolean;
}
