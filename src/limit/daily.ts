/**
 * Limite diário bruto: a sobra do ciclo dividida pelos dias que faltam. O piso
 * é zero, tanto na sobra quanto nos dias, e a divisão truncar em vez de
 * arredondar é o que mantém `floor(142000 / 31) = 4580`. Arredondar daria
 * 4581 e o teto do dia passaria a sobra do ciclo.
 */
export function dailyLimit(remaining: number, daysRemaining: number): number {
	if (remaining <= 0 || daysRemaining <= 0) return 0;
	return Math.floor(remaining / daysRemaining);
}

/**
 * Balde de uma porcentagem da renda, com o mesmo arredondamento do módulo de
 * split: metade arredonda para cima, e o resultado é o teto da dívida ou do
 * aporte dentro do ciclo.
 */
export function bucket(income: number, percent: number): number {
	return Math.round((income * percent) / 100);
}

/**
 * Quanto passou do teto. A conta é só aritmética: sem renda o teto é zero e
 * tudo fica acima dele. Quem decide não falar de excesso quando não há renda é
 * `limitWarnings`, não esta função.
 */
export function excess(total: number, ceiling: number): number {
	return Math.max(0, total - ceiling);
}
