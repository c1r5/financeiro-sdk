/** Magnitude monetária em centavos. A direção fica no tipo do lançamento. */
export declare class Money {
    private readonly magnitude;
    private constructor();
    static is_valid(amount: number): boolean;
    static from(amount: number): Money;
    get value(): number;
    equals(other: Money): boolean;
}
