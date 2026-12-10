export { CivilDate } from './ledger/domain/civil-date';
export { Money } from './ledger/domain/money';
export { DomainError } from './ledger/domain/error';
export type { AccountCategory, Account, AccountType } from './ledger/domain/account';
export type {
	TransactionCategory,
	Installment,
	TransactionType,
	Transaction
} from './ledger/domain/transaction';
export type { AccountBalance, Balances } from './ledger/domain/balances';
export { registrarLinha } from './ledger/domain/record-entry';
export type { NewEntry } from './ledger/domain/record-entry';
export { calcularSaldos } from './ledger/domain/calculate-balances';
export { ordenar } from './ledger/domain/sort-entries';
export { buscar, filtrarPorMes, filtrarPorTipo } from './ledger/domain/filter-entries';
export { isEntrada, isSaida } from './ledger/domain/classify-entry';
export {
	calcularSaldoDisponivelAposCada,
	deltaSaldoDisponivel
} from './ledger/domain/available-balance';
export { consultarSaldos } from './ledger/application/query-balances';
export { listarTransacoes } from './ledger/application/list-transactions';
export type { TransactionFilter } from './ledger/application/list-transactions';
export { registrarTransacao } from './ledger/application/register-transaction';
export type { TransactionInput } from './ledger/application/register-transaction';
export { removerTransacao } from './ledger/application/remove-transaction';
export type { IdGenerator } from './ledger/ports/id-generator';
export type { Clock } from './ledger/ports/clock';
export type { LedgerRepository } from './ledger/ports/ledger-repository';
export { CATEGORIAS, categoriasPorFluxo, ehDivida, labelCategoria } from './categories/catalog';
export type { Category, CategoryFlow } from './categories/catalog';
export { validarConfiguracao } from './settings/settings';
export type { Settings, IncomeSplit } from './settings/settings';
export { estadoDoSaldo, estadoDoUso } from './indicators/state';
export type { HealthState } from './indicators/state';
export { abrirConta, poupancaDoProposito, poupancasVinculadas } from './account/account';
export type { AccountOpening } from './account/account';
export { avancarMes, dataUtc, diaDaSemana, diasNoMes, partes, somarDias } from './calendar';
export {
	DESCRICAO_AJUSTE_FATURA_ATUAL,
	DESCRICAO_VALOR_BASE_FATURA,
	avancarReferencia,
	calcularFaturaReferencia,
	calcularVencimento,
	criarAjusteFaturaAtual,
	criarCartao,
	criarValorBase,
	encontrarAjusteFaturaAtual,
	encontrarValorBase,
	gerarFatura,
	gerarResumo,
	listarReferencias,
	proximaReferencia,
	referenciaAtual,
	registrarGasto,
	registrarGastoParcelado,
	registrarPagamento,
	registrarParcelamentoEmAndamento
} from './card/card';
export type { Card, Invoice, NewCard, CardSummary } from './card/card';
export {
	aplicavelNoMes,
	criarRecorrente,
	dataDaOcorrencia,
	desvincularPagamento,
	listarPendentesNoMes,
	marcarComoPaga,
	marcarComoPrevista,
	statusNoMes,
	vincularPagamentosUnicos
} from './recurring/recurring';
export type { Recurring } from './recurring/recurring';
export {
	aplicavelNoMes as previsaoAplicavelNoMes,
	aplicarASerie,
	contaNaProjecao,
	definirValorDoDia,
	desvincularPagamento as desvincularPagamentoPrevisao,
	excluirOcorrencia,
	marcarDiaPago,
	ocorreNoDia,
	reverterDia,
	rotuloDiasSemana,
	statusNoDia,
	valorNoDia
} from './forecast/forecast';
export type { Frequency, Forecast } from './forecast/forecast';
export {
	HORIZONTE_PROXIMA_ENTRADA_DIAS,
	JANELA_GASTO_DIARIO_PADRAO,
	aplicarGastoHipotetico,
	calcularDataDoAperto,
	calcularEventosFatura,
	calcularGastoAvulsoMedioDiario,
	calcularGastoDiarioDisponivel,
	fluxoRealNoDia,
	limiteDiarioSustentavel,
	limiteGastoDiario,
	projetarSaldo,
	proximaEntradaRelevante,
	resumirFluxo,
	saldoDisponivelAteData
} from './projection/projection';
export type {
	CrunchDate,
	ProjectedDay,
	InvoiceEvent,
	ProjectionEvent,
	NextIncomeEvent
} from './projection/projection';
export {
	calcularDivisao,
	calcularEntradasProjetadas,
	calcularReservaAcumulada,
	calcularUsoDividas,
	projetarCustoDividas
} from './split/split';
export type {
	DebtCostHorizon,
	DebtLine,
	DebtUsageSource,
	DebtLineRef,
	SplitResult,
	DebtUsage
} from './split/split';
