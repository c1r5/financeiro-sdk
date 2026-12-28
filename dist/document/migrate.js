import { BASE_INVOICE_VALUE_DESCRIPTION } from '../card/card';
import { DOCUMENT_VERSION, emptyDocument } from './schema';
const CATEGORY_FROM_LEGACY = {
    salario: 'salary',
    freelance: 'freelance',
    rendimentos: 'earnings',
    alimentacao: 'food',
    mercado: 'groceries',
    farmacia: 'pharmacy',
    saude: 'health',
    transporte: 'transport',
    moradia: 'housing',
    contas: 'utilities',
    assinaturas: 'subscriptions',
    lazer: 'leisure',
    educacao: 'education',
    investimento: 'investment',
    poupanca: 'savings',
    divida: 'debt',
    impostos: 'taxes',
    outros: 'other',
    transferencia: 'transfer',
    'cartao-credito': 'credit-card'
};
/**
 * Sobe o documento até a v27. Os passos 1 a 18 copiam a escada de
 * `controle-financeiro/frontend/src/lib/services/storage.service.ts` (linhas 41-417).
 * A v19 troca as chaves e os enumeradores para o inglês do SDK. A v20
 * acrescenta `settings.installments`, `forecasts[].accountId` e
 * `budgets[].updatedAt`. A v21 acrescenta `categories[].label`. A v22
 * acrescenta `rollovers[].reserveAccountId` e `rollovers[].sweeps`. A v23
 * acrescenta estado, conta padrão e metadados aos fundos. A v24 acrescenta
 * estado, vencimento e recorrência vinculada às dívidas planejadas. A v25 acrescenta
 * prazo, aporte mensal e carimbo às metas de reserva. A v26 acrescenta
 * metadados opcionais aos ativos e fotografias mensais do patrimônio. A v27
 * amplia o fechamento mensal com status, subtotais, nota, itens e campos por
 * categoria.
 *
 * IDs novos (v1 e v17) saem do `IdGenerator` no lugar de `gerarId()`.
 */
export function migrateDocument(raw, ids) {
    let dados = isLoose(raw) ? { ...raw } : {};
    let versao = versionOf(dados);
    if (!versao || versao === 1) {
        dados = migrarV1ParaV2(dados, ids);
        versao = 2;
    }
    if (versao === 2) {
        dados = migrarV2ParaV3(dados);
        versao = 3;
    }
    if (versao === 3) {
        dados = migrarV3ParaV4(dados);
        versao = 4;
    }
    if (versao === 4) {
        dados = migrarV4ParaV5(dados);
        versao = 5;
    }
    if (versao === 5) {
        dados = migrarV5ParaV6(dados);
        versao = 6;
    }
    if (versao === 6) {
        dados = migrarV6ParaV7(dados);
        versao = 7;
    }
    if (versao === 7) {
        dados = migrarV7ParaV8(dados);
        versao = 8;
    }
    if (versao === 8) {
        dados = migrarV8ParaV9(dados);
        versao = 9;
    }
    if (versao === 9) {
        dados = migrarV9ParaV10(dados);
        versao = 10;
    }
    if (versao === 10) {
        dados = migrarV10ParaV11(dados);
        versao = 11;
    }
    if (versao === 11) {
        dados = migrarV11ParaV12(dados);
        versao = 12;
    }
    if (versao === 12) {
        dados = migrarV12ParaV13(dados);
        versao = 13;
    }
    if (versao === 13) {
        dados = migrarV13ParaV14(dados);
        versao = 14;
    }
    if (versao === 14) {
        dados = migrarV14ParaV15(dados);
        versao = 15;
    }
    if (versao === 15) {
        dados = migrarV15ParaV16(dados);
        versao = 16;
    }
    if (versao === 16) {
        dados = migrarV16ParaV17(dados);
        versao = 17;
    }
    if (versao === 17) {
        dados = migrarV17ParaV18(dados, ids);
        versao = 18;
    }
    if (versao === 18) {
        const v19 = migrarV18ParaV19(dados);
        const v20 = migrarV19ParaV20(v19);
        const v21 = migrarV20ParaV21(v20);
        const v22 = migrarV21ParaV22(v21);
        const v23 = migrarV22ParaV23(v22);
        return upToV27(migrarV24ParaV25(migrarV23ParaV24(v23)));
    }
    if (versao === 19) {
        const v20 = migrarV19ParaV20(dados);
        const v21 = migrarV20ParaV21(v20);
        const v22 = migrarV21ParaV22(v21);
        const v23 = migrarV22ParaV23(v22);
        return upToV27(migrarV24ParaV25(migrarV23ParaV24(v23)));
    }
    if (versao === 20) {
        const v21 = migrarV20ParaV21(dados);
        const v22 = migrarV21ParaV22(v21);
        const v23 = migrarV22ParaV23(v22);
        return upToV27(migrarV24ParaV25(migrarV23ParaV24(v23)));
    }
    if (versao === 21) {
        const v22 = migrarV21ParaV22(dados);
        const v23 = migrarV22ParaV23(v22);
        return upToV27(migrarV24ParaV25(migrarV23ParaV24(v23)));
    }
    if (versao === 22) {
        const v23 = migrarV22ParaV23(dados);
        return upToV27(migrarV24ParaV25(migrarV23ParaV24(v23)));
    }
    if (versao === 23)
        return upToV27(migrarV24ParaV25(migrarV23ParaV24(dados)));
    if (versao === 24)
        return upToV27(migrarV24ParaV25(dados));
    if (versao === 25)
        return upToV27(dados);
    if (versao === 26)
        return migrarV26ParaV27(dados);
    if (versao === DOCUMENT_VERSION) {
        return asDocument(dados);
    }
    const v23 = migrarV22ParaV23(migrarV21ParaV22(migrarV20ParaV21(migrarV19ParaV20(migrarV18ParaV19(dados)))));
    const v24 = migrarV23ParaV24(v23);
    return upToV27(migrarV24ParaV25(v24));
}
function versionOf(dados) {
    const value = dados.versao ?? dados.version;
    return typeof value === 'number' ? value : 0;
}
function migrarV1ParaV2(dados, ids) {
    const transacoesCartao = asLooseArray(dados.transacoesCartao);
    const transacoes = [...asLooseArray(dados.transacoes)];
    for (const tc of transacoesCartao) {
        if (tc.tipo === 'gasto') {
            transacoes.push({
                id: ids.newId(),
                data: tc.data,
                descricao: tc.descricao,
                tipo: 'gasto-cartao',
                valor: tc.valor,
                categoria: tc.categoria,
                contaId: tc.cartaoId,
                cartaoId: tc.cartaoId,
                faturaReferencia: tc.faturaReferencia,
                criadoEm: tc.criadoEm
            });
        }
        else if (tc.tipo === 'pagamento') {
            if (typeof tc.transacaoLedgerId === 'string') {
                const existente = transacoes.find((t) => t.id === tc.transacaoLedgerId);
                if (existente) {
                    existente.faturaReferencia = tc.faturaReferencia;
                    continue;
                }
            }
            transacoes.push({
                id: ids.newId(),
                data: tc.data,
                descricao: tc.descricao,
                tipo: 'pagamento-fatura',
                valor: tc.valor,
                categoria: tc.categoria,
                contaId: tc.cartaoId,
                cartaoId: tc.cartaoId,
                faturaReferencia: tc.faturaReferencia,
                criadoEm: tc.criadoEm
            });
        }
    }
    return {
        configuracao: dados.configuracao,
        contas: dados.contas ?? [],
        transacoes,
        cartoes: dados.cartoes ?? [],
        recorrentes: dados.recorrentes ?? [],
        versao: 2
    };
}
function migrarV2ParaV3(dados) {
    const configuracao = isLoose(dados.configuracao) ? { ...dados.configuracao } : {};
    return {
        ...dados,
        recorrentes: dados.recorrentes ?? [],
        configuracao: {
            ...configuracao,
            divisao: configuracao.divisao ?? { geral: 70, dividas: 20, reserva: 10 }
        },
        versao: 3
    };
}
function migrarV3ParaV4(dados) {
    return {
        ...dados,
        recorrentes: asLooseArray(dados.recorrentes).map((r) => {
            if (typeof r.mesInicio === 'string')
                return r;
            return { ...r, mesInicio: monthFromCreatedAt(r.criadoEm) };
        }),
        versao: 4
    };
}
function migrarV4ParaV5(dados) {
    return {
        ...dados,
        recorrentes: asLooseArray(dados.recorrentes).map((r) => {
            if (typeof r.dataInicio === 'string')
                return r;
            const mesInicio = typeof r.mesInicio === 'string' ? r.mesInicio : undefined;
            const dataInicio = mesInicio ? `${mesInicio}-01` : `${monthFromCreatedAt(r.criadoEm)}-01`;
            return { ...r, dataInicio };
        }),
        versao: 5
    };
}
function migrarV5ParaV6(dados) {
    const contas = asLooseArray(dados.contas);
    return {
        ...dados,
        contas: contas.map((c) => {
            if (c.tipo !== 'poupanca' || c.contaVinculadaId)
                return c;
            const contaCorrente = contas.find((outra) => outra.tipo === 'corrente' && outra.ativa && outra.nome === c.nome);
            return contaCorrente ? { ...c, contaVinculadaId: contaCorrente.id } : c;
        }),
        versao: 6
    };
}
function migrarV6ParaV7(dados) {
    return {
        ...dados,
        historicoSimulacoes: dados.historicoSimulacoes ?? [],
        versao: 7
    };
}
function migrarV7ParaV8(dados) {
    return {
        ...dados,
        historicoSimulacoes: asLooseArray(dados.historicoSimulacoes).map((item) => item.tipo ? item : { ...item, tipo: 'saida' }),
        versao: 8
    };
}
function migrarV8ParaV9(dados) {
    const configuracao = isLoose(dados.configuracao) ? { ...dados.configuracao } : {};
    return {
        ...dados,
        configuracao: {
            ...configuracao,
            margemSeguranca: configuracao.margemSeguranca ?? 10000
        },
        versao: 9
    };
}
function migrarV9ParaV10(dados) {
    return { ...dados, versao: 10 };
}
function migrarV10ParaV11(dados) {
    return { ...dados, versao: 11 };
}
function migrarV11ParaV12(dados) {
    const transacoes = asLooseArray(dados.transacoes);
    return {
        ...dados,
        cartoes: asLooseArray(dados.cartoes).map((cartao) => {
            if (!isLoose(cartao.faturasManuais))
                return cartao;
            const faturasManuais = {};
            for (const [referencia, totalAnterior] of entriesOf(cartao.faturasManuais)) {
                const gastosJaLancados = transacoes
                    .filter((t) => t.tipo === 'gasto-cartao' &&
                    t.cartaoId === cartao.id &&
                    t.faturaReferencia === referencia)
                    .reduce((total, t) => total + numberOf(t.valor), 0);
                faturasManuais[referencia] = numberOf(totalAnterior) - gastosJaLancados;
            }
            return { ...cartao, faturasManuais };
        }),
        versao: 12
    };
}
function migrarV12ParaV13(dados) {
    return {
        ...dados,
        historicoSimulacoes: asLooseArray(dados.historicoSimulacoes).map((item) => {
            if (typeof item.frequencia === 'string')
                return item;
            const { recorrente, ...resto } = item;
            return {
                ...resto,
                frequencia: recorrente ? 'mensal' : 'pontual'
            };
        }),
        versao: 13
    };
}
function migrarV13ParaV14(dados) {
    const configuracao = isLoose(dados.configuracao) ? { ...dados.configuracao } : {};
    delete configuracao.gastoDiarioFixo;
    delete configuracao.gastoDiarioFixoAssinatura;
    delete configuracao.pisoGastoDiario;
    return {
        ...dados,
        configuracao,
        versao: 14
    };
}
function migrarV14ParaV15(dados) {
    return { ...dados, versao: 15 };
}
function migrarV15ParaV16(dados) {
    return { ...dados, versao: 16 };
}
function migrarV16ParaV17(dados) {
    return { ...dados, versao: 17 };
}
function dataDoIso(iso) {
    const data = iso?.slice(0, 10) ?? '';
    return /^\d{4}-\d{2}-\d{2}$/.test(data) ? data : '1970-01-01';
}
function migrarV17ParaV18(dados, ids) {
    const transacoes = [...asLooseArray(dados.transacoes)];
    const recorrentes = vincularPagamentosUnicos(asLooseArray(dados.recorrentes), transacoes);
    const contas = asLooseArray(dados.contas).map((conta) => {
        if (conta.tipo !== 'poupanca' || conta.contaVinculadaId || numberOf(conta.saldoInicial) <= 0) {
            return conta;
        }
        transacoes.push({
            id: ids.newId(),
            data: dataDoIso(typeof conta.criadoEm === 'string' ? conta.criadoEm : undefined),
            descricao: `Saldo inicial de ${String(conta.nome ?? '')}`,
            tipo: 'entrada',
            valor: conta.saldoInicial,
            categoria: 'outros',
            contaId: conta.id,
            criadoEm: typeof conta.criadoEm === 'string' ? conta.criadoEm : '1970-01-01T00:00:00.000Z'
        });
        return { ...conta, saldoInicial: 0 };
    });
    const cartoes = asLooseArray(dados.cartoes).map((cartao) => {
        const manuais = isLoose(cartao.faturasManuais) ? cartao.faturasManuais : undefined;
        if (manuais) {
            for (const [referencia, valorBruto] of entriesOf(manuais)) {
                const valor = numberOf(valorBruto);
                if (!valor)
                    continue;
                transacoes.push({
                    id: ids.newId(),
                    data: `${referencia}-01`,
                    descricao: BASE_INVOICE_VALUE_DESCRIPTION,
                    tipo: valor > 0 ? 'gasto-cartao' : 'pagamento-fatura',
                    valor: Math.abs(valor),
                    categoria: 'cartao-credito',
                    contaId: cartao.id,
                    cartaoId: cartao.id,
                    faturaReferencia: referencia,
                    criadoEm: cartao.criadoEm
                });
            }
        }
        if (!manuais)
            return cartao;
        const resto = { ...cartao };
        delete resto.faturasManuais;
        return resto;
    });
    return { ...dados, contas, transacoes, cartoes, recorrentes, versao: 18 };
}
function vincularPagamentosUnicos(recorrentes, transacoes) {
    const usados = new Set();
    for (const recorrente of recorrentes) {
        if (!isLoose(recorrente.pagamentosPorMes))
            continue;
        for (const [, id] of entriesOf(recorrente.pagamentosPorMes)) {
            if (typeof id === 'string')
                usados.add(id);
        }
    }
    return recorrentes.map((recorrente) => {
        const pagamentosPorMes = isLoose(recorrente.pagamentosPorMes)
            ? { ...recorrente.pagamentosPorMes }
            : {};
        let mudou = false;
        const statusPorMes = isLoose(recorrente.statusPorMes) ? recorrente.statusPorMes : {};
        for (const [mesRef, status] of entriesOf(statusPorMes)) {
            if (status !== 'paga' || pagamentosPorMes[mesRef])
                continue;
            const candidatos = transacoes.filter((t) => {
                if (typeof t.id !== 'string' || usados.has(t.id))
                    return false;
                if (typeof t.data !== 'string' || t.data.slice(0, 7) !== mesRef)
                    return false;
                if (t.valor !== recorrente.valorEsperado)
                    return false;
                if (t.categoria !== recorrente.categoria)
                    return false;
                if (recorrente.cartaoId) {
                    return t.tipo === 'gasto-cartao' && t.cartaoId === recorrente.cartaoId;
                }
                if (recorrente.tipo === 'entrada') {
                    return t.tipo === 'entrada' && t.contaId === recorrente.contaId;
                }
                return ((t.tipo === 'saida' || t.tipo === 'pagamento-fatura') && t.contaId === recorrente.contaId);
            });
            if (candidatos.length !== 1)
                continue;
            const unico = candidatos[0];
            if (typeof unico.id !== 'string')
                continue;
            pagamentosPorMes[mesRef] = unico.id;
            usados.add(unico.id);
            mudou = true;
        }
        if (!mudou)
            return recorrente;
        return { ...recorrente, pagamentosPorMes };
    });
}
function migrarV18ParaV19(dados) {
    const configuracao = isLoose(dados.configuracao) ? dados.configuracao : {};
    return {
        version: 19,
        settings: {
            currency: stringOf(configuracao.moeda, 'BRL'),
            split: mapSplit(configuracao.divisao),
            safetyMargin: numberOf(configuracao.margemSeguranca, 10000)
        },
        accounts: asLooseArray(dados.contas).map(mapAccount),
        transactions: asLooseArray(dados.transacoes).map(mapTransaction),
        cards: asLooseArray(dados.cartoes).map(mapCard),
        recurrings: asLooseArray(dados.recorrentes).map(mapRecurring),
        forecasts: asLooseArray(dados.historicoSimulacoes ?? dados.forecasts).map(mapForecast),
        budgets: asLooseArray(dados.budgets).map(mapBudget),
        funds: asLooseArray(dados.funds).map(mapFund),
        reserves: asLooseArray(dados.reserves).map(mapReserve),
        networth: asLooseArray(dados.networth).map(mapNetworth),
        closes: asLooseArray(dados.closes).map(mapClose),
        rollovers: asLooseArray(dados.rollovers).map(mapRollover),
        debtPlans: asLooseArray(dados.debtPlans).map(mapDebtPlan),
        categories: asLooseArray(dados.categories).map(mapCategoryRow)
    };
}
function mapSplit(raw) {
    const split = isLoose(raw) ? raw : {};
    return {
        general: numberOf(split.geral ?? split.general, 70),
        debts: numberOf(split.dividas ?? split.debts, 20),
        reserve: numberOf(split.reserva ?? split.reserve, 10)
    };
}
function migrarV19ParaV20(dados) {
    const base = emptyDocument();
    return {
        ...base,
        version: 20,
        settings: mapSettings(dados.settings),
        accounts: asLooseArray(dados.accounts).map(mapAccount),
        transactions: asLooseArray(dados.transactions).map(mapTransaction),
        cards: asLooseArray(dados.cards).map(mapCard),
        recurrings: asLooseArray(dados.recurrings).map(mapRecurring),
        forecasts: asLooseArray(dados.forecasts).map(mapForecast),
        budgets: asLooseArray(dados.budgets).map(mapBudget),
        funds: asLooseArray(dados.funds).map(mapFund),
        reserves: asLooseArray(dados.reserves).map(mapReserve),
        networth: asLooseArray(dados.networth).map(mapNetworth),
        closes: asLooseArray(dados.closes).map(mapClose),
        rollovers: asLooseArray(dados.rollovers).map(mapRollover),
        debtPlans: asLooseArray(dados.debtPlans).map(mapDebtPlan),
        categories: asLooseArray(dados.categories).map(mapCategoryRow)
    };
}
/** A v21 só acrescenta `categories[].label`; o que veio na v20 já cabe. */
function migrarV20ParaV21(dados) {
    const base = emptyDocument();
    return {
        ...base,
        ...dados,
        version: 21,
        settings: mapSettings(dados.settings),
        rollovers: asLooseArray(dados.rollovers).map(mapRollover),
        categories: asLooseArray(dados.categories).map(mapCategoryRow)
    };
}
/** A v22 acrescenta `rollovers[].reserveAccountId` e `rollovers[].sweeps`, opcionais. */
function migrarV21ParaV22(dados) {
    const base = emptyDocument();
    return {
        ...base,
        ...dados,
        version: 22,
        settings: mapSettings(dados.settings),
        rollovers: asLooseArray(dados.rollovers).map(mapRollover)
    };
}
/** A v23 acrescenta conta padrão, atividade e carimbos aos fundos existentes. */
function migrarV22ParaV23(dados) {
    const base = emptyDocument();
    return {
        ...base,
        ...dados,
        version: 23,
        settings: mapSettings(dados.settings),
        funds: asLooseArray(dados.funds).map(mapFund),
        rollovers: asLooseArray(dados.rollovers).map(mapRollover)
    };
}
function migrarV23ParaV24(dados) {
    return {
        ...emptyDocument(),
        ...dados,
        version: 24,
        settings: mapSettings(dados.settings),
        debtPlans: asLooseArray(dados.debtPlans).map(mapDebtPlan)
    };
}
function migrarV24ParaV25(dados) {
    return {
        ...emptyDocument(),
        ...dados,
        version: 25,
        settings: mapSettings(dados.settings),
        reserves: asLooseArray(dados.reserves).map(mapReserveTarget),
        debtPlans: asLooseArray(dados.debtPlans).map(mapDebtPlan)
    };
}
function migrarV25ParaV26(dados) {
    return {
        ...emptyDocument(),
        ...dados,
        version: 26,
        settings: mapSettings(dados.settings),
        networth: asLooseArray(dados.networth).map(mapNetworth),
        networthSnapshots: asLooseArray(dados.networthSnapshots).map(mapNetWorthSnapshot)
    };
}
function migrarV26ParaV27(dados) {
    return {
        ...emptyDocument(),
        ...dados,
        version: DOCUMENT_VERSION,
        settings: mapSettings(dados.settings),
        closes: asLooseArray(dados.closes).map(mapClose)
    };
}
function upToV27(dados) {
    return migrarV26ParaV27(migrarV25ParaV26(dados));
}
function mapReserveTarget(raw) {
    const target = {
        targetMonths: numberOf(raw.targetMonths),
        monthlyContribution: numberOf(raw.monthlyContribution),
        updatedAt: stringOf(raw.updatedAt)
    };
    if (typeof raw.targetDate === 'string')
        target.targetDate = raw.targetDate;
    return target;
}
function asDocument(dados) {
    if (typeof dados.version === 'number' && dados.settings) {
        if (dados.version < DOCUMENT_VERSION) {
            if (dados.version === 26)
                return migrarV26ParaV27(dados);
            const v25 = dados.version < 25
                ? migrarV24ParaV25((dados.version < 24 ? migrarV23ParaV24(dados) : dados))
                : dados;
            return upToV27(v25);
        }
        return {
            ...emptyDocument(),
            ...dados,
            version: DOCUMENT_VERSION
        };
    }
    const v23 = migrarV22ParaV23(migrarV21ParaV22(migrarV20ParaV21(migrarV19ParaV20(migrarV18ParaV19(dados)))));
    const v24 = migrarV23ParaV24(v23);
    return upToV27(migrarV24ParaV25(v24));
}
function mapSettings(raw) {
    const fallback = emptyDocument().settings;
    if (!isLoose(raw))
        return fallback;
    const split = isLoose(raw.divisao) ? raw.divisao : isLoose(raw.split) ? raw.split : {};
    return {
        currency: stringOf(raw.moeda ?? raw.currency, fallback.currency),
        split: {
            general: numberOf(split.geral ?? split.general, fallback.split.general),
            debts: numberOf(split.dividas ?? split.debts, fallback.split.debts),
            reserve: numberOf(split.reserva ?? split.reserve, fallback.split.reserve)
        },
        safetyMargin: numberOf(raw.margemSeguranca ?? raw.safetyMargin, fallback.safetyMargin),
        installments: raw.installments === 'warn' || raw.installments === 'block' ? raw.installments : 'block'
    };
}
function mapAccount(raw) {
    const account = {
        id: stringOf(raw.id),
        type: raw.tipo === 'poupanca' || raw.type === 'savings' ? 'savings' : 'checking',
        name: stringOf(raw.nome ?? raw.name),
        description: stringOf(raw.descricao ?? raw.description),
        openingBalance: numberOf(raw.saldoInicial ?? raw.openingBalance),
        active: booleanOf(raw.ativa ?? raw.active, true),
        createdAt: stringOf(raw.criadoEm ?? raw.createdAt)
    };
    const linked = raw.contaVinculadaId ?? raw.linkedAccountId;
    if (typeof linked === 'string')
        account.linkedAccountId = linked;
    const category = raw.categoria ?? raw.category;
    if (category === 'objetivo' || category === 'goal')
        account.category = 'goal';
    else if (category === 'reserva' || category === 'reserve')
        account.category = 'reserve';
    return account;
}
function mapTransaction(raw) {
    const transaction = {
        id: stringOf(raw.id),
        date: stringOf(raw.data ?? raw.date),
        description: stringOf(raw.descricao ?? raw.description),
        type: mapTransactionType(raw.tipo ?? raw.type),
        amount: numberOf(raw.valor ?? raw.amount),
        category: mapCategory(raw.categoria ?? raw.category),
        accountId: stringOf(raw.contaId ?? raw.accountId),
        createdAt: stringOf(raw.criadoEm ?? raw.createdAt)
    };
    const destination = raw.contaDestinoId ?? raw.destinationAccountId;
    if (typeof destination === 'string')
        transaction.destinationAccountId = destination;
    const cardId = raw.cartaoId ?? raw.cardId;
    if (typeof cardId === 'string')
        transaction.cardId = cardId;
    const invoice = raw.faturaReferencia ?? raw.invoiceReference;
    if (typeof invoice === 'string')
        transaction.invoiceReference = invoice;
    const parcela = raw.parcela ?? raw.installment;
    if (isLoose(parcela)) {
        transaction.installment = {
            current: numberOf(parcela.atual ?? parcela.current),
            total: numberOf(parcela.total)
        };
    }
    const group = raw.grupoParcelamentoId ?? raw.installmentGroupId;
    if (typeof group === 'string')
        transaction.installmentGroupId = group;
    return transaction;
}
function mapCard(raw) {
    return {
        id: stringOf(raw.id),
        name: stringOf(raw.nome ?? raw.name),
        limit: numberOf(raw.limite ?? raw.limit),
        closingDay: numberOf(raw.diaFechamento ?? raw.closingDay),
        dueDay: numberOf(raw.diaVencimento ?? raw.dueDay),
        color: stringOf(raw.cor ?? raw.color),
        active: booleanOf(raw.ativo ?? raw.active, true),
        createdAt: stringOf(raw.criadoEm ?? raw.createdAt)
    };
}
function mapRecurring(raw) {
    const recurring = {
        id: stringOf(raw.id),
        name: stringOf(raw.nome ?? raw.name),
        category: mapCategory(raw.categoria ?? raw.category),
        type: mapFlow(raw.tipo ?? raw.type),
        expectedAmount: numberOf(raw.valorEsperado ?? raw.expectedAmount),
        dueDay: numberOf(raw.diaVencimento ?? raw.dueDay),
        startsOn: stringOf(raw.dataInicio ?? raw.startsOn),
        accountId: stringOf(raw.contaId ?? raw.accountId),
        active: booleanOf(raw.ativa ?? raw.active, true),
        statusByMonth: mapStatusByMonth(raw.statusPorMes ?? raw.statusByMonth),
        createdAt: stringOf(raw.criadoEm ?? raw.createdAt)
    };
    const endsOn = raw.dataFim ?? raw.endsOn;
    if (typeof endsOn === 'string')
        recurring.endsOn = endsOn;
    const cardId = raw.cartaoId ?? raw.cardId;
    if (typeof cardId === 'string')
        recurring.cardId = cardId;
    const removedAt = raw.removedAt;
    if (typeof removedAt === 'string')
        recurring.removedAt = removedAt;
    const payments = raw.pagamentosPorMes ?? raw.paymentsByMonth;
    if (isLoose(payments))
        recurring.paymentsByMonth = stringRecord(payments);
    const paidOn = raw.paidOnByMonth;
    if (isLoose(paidOn))
        recurring.paidOnByMonth = stringRecord(paidOn);
    const paidAmount = raw.paidAmountByMonth;
    if (isLoose(paidAmount))
        recurring.paidAmountByMonth = numberRecord(paidAmount);
    return recurring;
}
function mapForecast(raw) {
    const forecast = {
        id: stringOf(raw.id),
        name: stringOf(raw.nome ?? raw.name),
        amount: numberOf(raw.valor ?? raw.amount),
        type: mapFlow(raw.tipo ?? raw.type),
        frequency: mapFrequency(raw.frequencia ?? raw.frequency),
        date: stringOf(raw.data ?? raw.date)
    };
    if (Array.isArray(raw.weekdays ?? raw.diasSemana)) {
        forecast.weekdays = (raw.weekdays ?? raw.diasSemana);
    }
    const endsOn = raw.dataFim ?? raw.endsOn;
    if (typeof endsOn === 'string')
        forecast.endsOn = endsOn;
    const status = raw.statusPorDia ?? raw.statusByDay;
    if (isLoose(status)) {
        const statusByDay = {};
        for (const [day, value] of entriesOf(status)) {
            if (value === 'paga' || value === 'paid')
                statusByDay[day] = 'paid';
        }
        forecast.statusByDay = statusByDay;
    }
    const payments = raw.pagamentosPorDia ?? raw.paymentsByDay;
    if (isLoose(payments))
        forecast.paymentsByDay = stringRecord(payments);
    const paidOn = raw.paidOnByDay;
    if (isLoose(paidOn))
        forecast.paidOnByDay = stringRecord(paidOn);
    const paidAmount = raw.paidAmountByDay;
    if (isLoose(paidAmount))
        forecast.paidAmountByDay = numberRecord(paidAmount);
    const amounts = raw.valoresPorDia ?? raw.amountsByDay;
    if (isLoose(amounts))
        forecast.amountsByDay = numberRecord(amounts);
    const excluded = raw.ocorrenciasExcluidas ?? raw.excludedDates ?? raw.excluded;
    if (Array.isArray(excluded))
        forecast.excludedDates = excluded.map((item) => String(item));
    const category = raw.categoria ?? raw.category;
    if (typeof category === 'string')
        forecast.category = mapCategory(category);
    const accountId = raw.contaId ?? raw.accountId;
    if (typeof accountId === 'string' && accountId.length > 0)
        forecast.accountId = accountId;
    return forecast;
}
function mapBudget(raw) {
    const budget = {
        category: mapCategory(raw.category ?? raw.categoria),
        ceiling: numberOf(raw.ceiling ?? raw.teto)
    };
    if (typeof raw.updatedAt === 'string')
        budget.updatedAt = raw.updatedAt;
    return budget;
}
function mapFund(raw) {
    const fund = {
        id: stringOf(raw.id),
        name: stringOf(raw.name ?? raw.nome),
        category: mapCategory(raw.category ?? raw.categoria),
        target: numberOf(raw.target ?? raw.alvo),
        due: stringOf(raw.due ?? raw.vencimento),
        start: stringOf(raw.start ?? raw.inicio),
        active: booleanOf(raw.active, true),
        movements: asLooseArray(raw.movements).map((row, index) => ({
            id: typeof row.id === 'string' && row.id.length > 0 ? row.id : `legacy-${row.date}-${row.amount}-${index}`,
            date: stringOf(row.date),
            amount: numberOf(row.amount),
            kind: row.kind === 'spend' || row.kind === 'adjust' || row.kind === 'deposit' ? row.kind : 'accrue',
            ...(typeof row.transactionId === 'string' ? { transactionId: row.transactionId } : {}),
            ...(typeof row.note === 'string' ? { note: row.note } : {})
        }))
    };
    const accountId = raw.accountId ?? raw.contaId;
    const createdAt = raw.createdAt ?? raw.criadoEm;
    const updatedAt = raw.updatedAt ?? raw.atualizadoEm;
    if (typeof accountId === 'string' && accountId.length > 0)
        fund.accountId = accountId;
    if (typeof createdAt === 'string')
        fund.createdAt = createdAt;
    if (typeof updatedAt === 'string')
        fund.updatedAt = updatedAt;
    return fund;
}
function mapReserve(raw) {
    return { targetMonths: numberOf(raw.targetMonths) };
}
function mapNetworth(raw) {
    const kind = raw.kind;
    const known = kind === 'cash' || kind === 'investment' || kind === 'property' || kind === 'vehicle' || kind === 'other'
        ? kind
        : 'other';
    const asset = {
        id: stringOf(raw.id),
        name: stringOf(raw.name),
        kind: known,
        value: numberOf(raw.value),
        active: booleanOf(raw.active, true)
    };
    if (typeof raw.acquiredOn === 'string')
        asset.acquiredOn = raw.acquiredOn;
    if (typeof raw.note === 'string')
        asset.note = raw.note;
    return asset;
}
function mapNetWorthSnapshot(raw) {
    const assets = isLoose(raw.assets) ? raw.assets : {};
    const liabilities = isLoose(raw.liabilities) ? raw.liabilities : {};
    return {
        month: stringOf(raw.month),
        asOf: stringOf(raw.asOf),
        assets: {
            ledger: numberOf(assets.ledger),
            manual: numberOf(assets.manual),
            total: numberOf(assets.total)
        },
        liabilities: {
            cards: numberOf(liabilities.cards),
            debts: numberOf(liabilities.debts),
            total: numberOf(liabilities.total)
        },
        net: numberOf(raw.net),
        breakdown: asLooseArray(raw.breakdown).map((row) => ({
            id: stringOf(row.id),
            name: stringOf(row.name),
            amount: numberOf(row.amount),
            side: row.side === 'liability' ? 'liability' : 'asset',
            source: row.source === 'asset' || row.source === 'card' || row.source === 'debt' ? row.source : 'account',
            ...(row.kind === 'cash' || row.kind === 'investment' || row.kind === 'property' || row.kind === 'vehicle' || row.kind === 'other'
                ? { kind: row.kind }
                : {})
        })),
        createdAt: stringOf(raw.createdAt)
    };
}
function mapClose(raw) {
    const cycle = isLoose(raw.cycle) ? raw.cycle : {};
    const basis = stringOf(raw.basis, 'cash');
    const planned = numberOf(raw.planned);
    const actual = numberOf(raw.actual);
    const categories = asLooseArray(raw.categories).map((row) => {
        const categoryPlanned = numberOf(row.planned);
        const categoryActual = numberOf(row.actual);
        const variance = numberOf(row.variance, categoryPlanned - categoryActual);
        const plannedSource = row.plannedSource === 'budget' || row.plannedSource === 'recurring' ||
            row.plannedSource === 'forecast' || row.plannedSource === 'mixed' || row.plannedSource === 'none'
            ? row.plannedSource
            : categoryPlanned > 0 ? 'budget' : 'none';
        return {
            category: mapCategory(row.category),
            planned: categoryPlanned,
            actual: categoryActual,
            variance,
            varianceBps: row.varianceBps === null
                ? null
                : numberOf(row.varianceBps, categoryPlanned !== 0 ? Math.round((variance * 10000) / categoryPlanned) : 0),
            status: row.status === 'on' || row.status === 'under' || row.status === 'over'
                ? row.status
                : legacyCategoryStatus(categoryPlanned, categoryActual, variance),
            plannedSource
        };
    });
    const subtotals = isLoose(raw.subtotals)
        ? mapCloseSubtotals(raw.subtotals)
        : legacySubtotals(basis, planned, actual);
    const record = {
        month: stringOf(raw.month),
        cycle: {
            start: stringOf(cycle.start),
            end: stringOf(cycle.end)
        },
        basis,
        status: raw.status === 'provisional' ? 'provisional' : 'closed',
        planned,
        actual,
        variance: numberOf(raw.variance),
        varianceBps: raw.varianceBps === null ? null : numberOf(raw.varianceBps),
        categories,
        subtotals,
        note: typeof raw.note === 'string' ? raw.note : null,
        openCommitments: numberOf(raw.openCommitments),
        warnings: asLooseArray(raw.warnings).map((row) => ({ code: stringOf(row.code) }))
    };
    if (typeof raw.closedAt === 'string')
        record.closedAt = raw.closedAt;
    if (Array.isArray(raw.transactions)) {
        record.transactions = asLooseArray(raw.transactions).map((row) => ({
            id: stringOf(row.id),
            date: stringOf(row.date),
            amount: numberOf(row.amount),
            description: stringOf(row.description),
            source: row.source === 'recurring' || row.source === 'forecast' ? row.source : 'transaction',
            category: mapCategory(row.category)
        }));
    }
    if (Array.isArray(raw.commitments)) {
        record.commitments = asLooseArray(raw.commitments).map((row) => ({
            id: stringOf(row.id),
            date: stringOf(row.date),
            amount: numberOf(row.amount),
            name: stringOf(row.name),
            source: row.source === 'recurring' || row.source === 'forecast' ? row.source : 'transaction',
            category: mapCategory(row.category)
        }));
    }
    return record;
}
function mapCloseSubtotals(raw) {
    const subtotal = (value) => {
        const row = isLoose(value) ? value : {};
        return { planned: numberOf(row.planned), actual: numberOf(row.actual) };
    };
    return {
        cash: subtotal(raw.cash),
        card: subtotal(raw.card),
        total: subtotal(raw.total)
    };
}
function legacySubtotals(basis, planned, actual) {
    if (basis === 'card') {
        return {
            cash: { planned: 0, actual: 0 },
            card: { planned, actual },
            total: { planned, actual }
        };
    }
    return {
        cash: { planned, actual },
        card: { planned: 0, actual: 0 },
        total: { planned, actual }
    };
}
function legacyCategoryStatus(planned, actual, variance) {
    if (planned === 0)
        return actual === 0 ? 'on' : 'over';
    const threshold = Math.max(100, Math.round((planned * 5) / 100));
    if (Math.abs(variance) <= threshold)
        return 'on';
    return variance > 0 ? 'under' : 'over';
}
function mapRollover(raw) {
    const mode = raw.mode;
    const stored = {
        category: mapCategory(raw.category),
        mode: mode === 'surplus' || mode === 'full' || mode === 'none' ? mode : 'none',
        baseCeiling: numberOf(raw.baseCeiling),
        startMonth: stringOf(raw.startMonth),
        history: asLooseArray(raw.history).map((row) => ({
            month: stringOf(row.month),
            spent: numberOf(row.spent),
            committed: numberOf(row.committed)
        }))
    };
    if (typeof raw.cap === 'number')
        stored.cap = raw.cap;
    if (typeof raw.reserveAccountId === 'string' && raw.reserveAccountId.length > 0) {
        stored.reserveAccountId = raw.reserveAccountId;
    }
    if (Array.isArray(raw.sweeps)) {
        stored.sweeps = asLooseArray(raw.sweeps).map((row) => {
            const sweep = {
                month: stringOf(row.month),
                amount: numberOf(row.amount)
            };
            if (typeof row.transactionId === 'string' && row.transactionId.length > 0) {
                sweep.transactionId = row.transactionId;
            }
            return sweep;
        });
    }
    return stored;
}
function mapDebtPlan(raw) {
    const debt = {
        id: stringOf(raw.id),
        name: stringOf(raw.name),
        balance: numberOf(raw.balance),
        monthlyRateBps: numberOf(raw.monthlyRateBps),
        minimumPayment: numberOf(raw.minimumPayment),
        active: booleanOf(raw.active, true)
    };
    const dueDay = numberOf(raw.dueDay);
    const recurringId = stringOf(raw.recurringId);
    if (dueDay > 0)
        debt.dueDay = dueDay;
    if (recurringId.length > 0)
        debt.recurringId = recurringId;
    return debt;
}
function mapCategoryRow(raw) {
    const row = {
        value: mapCategory(raw.value),
        flow: Array.isArray(raw.flow)
            ? raw.flow.filter((item) => item === 'income' || item === 'expense')
            : [],
        builtin: booleanOf(raw.builtin, false)
    };
    if (typeof raw.label === 'string' && raw.label.length > 0)
        row.label = raw.label;
    if (raw.group === 'debt')
        row.group = 'debt';
    return row;
}
function mapTransactionType(value) {
    if (value === 'entrada' || value === 'income')
        return 'income';
    if (value === 'saida' || value === 'expense')
        return 'expense';
    if (value === 'transferencia' || value === 'transfer')
        return 'transfer';
    if (value === 'gasto-cartao' || value === 'card-expense')
        return 'card-expense';
    return 'invoice-payment';
}
function mapFlow(value) {
    return value === 'entrada' || value === 'income' ? 'income' : 'expense';
}
function mapFrequency(value) {
    if (value === 'pontual' || value === 'once')
        return 'once';
    if (value === 'diario' || value === 'daily')
        return 'daily';
    return 'monthly';
}
function mapCategory(value) {
    if (typeof value !== 'string' || value.length === 0)
        return 'other';
    return CATEGORY_FROM_LEGACY[value] ?? value;
}
function mapStatusByMonth(raw) {
    if (!isLoose(raw))
        return {};
    const mapped = {};
    for (const [month, status] of entriesOf(raw)) {
        mapped[month] = status === 'paga' || status === 'paid' ? 'paid' : 'scheduled';
    }
    return mapped;
}
/**
 * Mês a partir de `criadoEm`. O frontend usa `new Date` no fuso local; aqui o
 * recorte é o prefixo UTC `YYYY-MM` do ISO, para o SDK permanecer puro.
 */
function monthFromCreatedAt(criadoEm) {
    const text = typeof criadoEm === 'string' ? criadoEm : '';
    const day = text.slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day.slice(0, 7) : '1970-01';
}
function isLoose(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function asLooseArray(value) {
    if (!Array.isArray(value))
        return [];
    return value.filter(isLoose);
}
function entriesOf(record) {
    const entries = [];
    for (const key in record) {
        if (Object.prototype.hasOwnProperty.call(record, key))
            entries.push([key, record[key]]);
    }
    return entries;
}
function stringRecord(raw) {
    const mapped = {};
    for (const [key, value] of entriesOf(raw)) {
        if (typeof value === 'string')
            mapped[key] = value;
    }
    return mapped;
}
function numberRecord(raw) {
    const mapped = {};
    for (const [key, value] of entriesOf(raw)) {
        if (typeof value === 'number')
            mapped[key] = value;
    }
    return mapped;
}
function stringOf(value, fallback = '') {
    return typeof value === 'string' ? value : fallback;
}
function numberOf(value, fallback = 0) {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
function booleanOf(value, fallback) {
    return typeof value === 'boolean' ? value : fallback;
}
//# sourceMappingURL=migrate.js.map