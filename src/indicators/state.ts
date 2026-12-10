export type HealthState = 'verde' | 'amarelo' | 'vermelho';

export function estadoDoUso(usedPercent: number): HealthState {
	if (usedPercent > 100) return 'vermelho';
	if (usedPercent > 80) return 'amarelo';
	return 'verde';
}

export function estadoDoSaldo(_balanceCents: number): HealthState {
	return 'verde';
}
