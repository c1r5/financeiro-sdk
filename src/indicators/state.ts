export type HealthState = 'green' | 'yellow' | 'red';

export function estadoDoUso(usedPercent: number): HealthState {
	if (usedPercent > 100) return 'red';
	if (usedPercent > 80) return 'yellow';
	return 'green';
}

export function estadoDoSaldo(_balanceCents: number): HealthState {
	return 'green';
}
