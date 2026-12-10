import { calcularSaldos } from '../domain/calculate-balances';
import type { Balances } from '../domain/balances';
import type { Clock } from '../ports/clock';
import type { LedgerRepository } from '../ports/ledger-repository';

export async function consultarSaldos(
	repository: LedgerRepository,
	clock: Clock
): Promise<Balances> {
	const accounts = await repository.listarContas();
	const transactions = await repository.listarTransacoes();
	return calcularSaldos(accounts, transactions, clock.today());
}
