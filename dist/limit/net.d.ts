/**
 * Limite diário líquido: a sobra menos o que passou do balde de dívida e do
 * balde de aporte. O piso é zero, então excesso maior que a sobra zera a renda
 * do dia sem nunca deixá-la negativa.
 */
export declare function netLimit(input: {
    remaining: number;
    debtsExcess: number;
    reserveExcess: number;
    daysRemaining: number;
}): {
    netRemaining: number;
    dailyLimitNet: number;
};
