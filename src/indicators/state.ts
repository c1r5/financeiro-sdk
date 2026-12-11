export type HealthState = 'green' | 'yellow' | 'red';

export function usageState(usedPercent: number): HealthState {
	if (usedPercent > 100) return 'red';
	if (usedPercent > 80) return 'yellow';
	return 'green';
}

/** Verde acima da margem, amarelo do zero até a margem, vermelho abaixo de zero. */
export function balanceState(net: number, margin: number): HealthState {
	if (net < 0) return 'red';
	if (net <= margin) return 'yellow';
	return 'green';
}
