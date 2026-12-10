export type HealthState = 'green' | 'yellow' | 'red';

export function usageState(usedPercent: number): HealthState {
	if (usedPercent > 100) return 'red';
	if (usedPercent > 80) return 'yellow';
	return 'green';
}
