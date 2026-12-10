import { calcularSaldos } from '../domain/calculate-balances';
export async function consultarSaldos(repository, clock) {
    const accounts = await repository.listarContas();
    const transactions = await repository.listarTransacoes();
    return calcularSaldos(accounts, transactions, clock.today());
}
//# sourceMappingURL=query-balances.js.map