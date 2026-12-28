export const DOCUMENT_VERSION = 27;
export const DOCUMENT_KEYS = [
    'version',
    'settings',
    'accounts',
    'transactions',
    'cards',
    'recurrings',
    'forecasts',
    'budgets',
    'funds',
    'reserves',
    'networth',
    'networthSnapshots',
    'closes',
    'rollovers',
    'debtPlans',
    'categories'
];
const money = {
    kind: 'number',
    required: true,
    domain: 'centavos, inteiro não negativo'
};
const civilDate = {
    kind: 'string',
    required: true,
    domain: 'data civil YYYY-MM-DD'
};
const monthRef = {
    kind: 'string',
    required: true,
    domain: 'mês YYYY-MM'
};
const isoInstant = {
    kind: 'string',
    required: true,
    domain: 'instante ISO-8601'
};
const id = {
    kind: 'string',
    required: true,
    domain: 'identificador estável'
};
const categoryValue = {
    kind: 'string',
    required: true,
    domain: 'identificador de categoria no catálogo em vigor'
};
function optional(node) {
    return { ...node, required: false };
}
function objectNode(domain, fields, required = true) {
    return { kind: 'object', required, domain, fields };
}
function arrayNode(domain, items, required = true) {
    return { kind: 'array', required, domain, items };
}
function enumNode(values, domain, required = true) {
    return { kind: 'enum', required, domain, values };
}
function recordNode(domain, recordValues, required = true) {
    return { kind: 'record', required, domain, recordValues };
}
const splitFields = [
    { name: 'general', schema: { kind: 'number', required: true, domain: 'percentual da faixa geral' } },
    { name: 'debts', schema: { kind: 'number', required: true, domain: 'percentual da faixa de dívidas' } },
    { name: 'reserve', schema: { kind: 'number', required: true, domain: 'percentual da faixa de reserva' } }
];
const settingsFields = [
    { name: 'currency', schema: { kind: 'string', required: true, domain: 'código da moeda, hoje só BRL' } },
    { name: 'split', schema: objectNode('divisão da renda, soma 100', splitFields) },
    { name: 'safetyMargin', schema: money },
    {
        name: 'installments',
        schema: enumNode(['warn', 'block'], 'política de parcelamento')
    }
];
const accountFields = [
    { name: 'id', schema: id },
    { name: 'type', schema: enumNode(['checking', 'savings'], 'tipo da conta') },
    { name: 'name', schema: { kind: 'string', required: true, domain: 'nome da instituição' } },
    { name: 'description', schema: { kind: 'string', required: true, domain: 'descrição livre' } },
    { name: 'openingBalance', schema: money },
    { name: 'active', schema: { kind: 'boolean', required: true, domain: 'conta em uso' } },
    { name: 'linkedAccountId', schema: optional({ kind: 'string', required: false, domain: 'corrente vinculada da poupança' }) },
    { name: 'category', schema: optional(enumNode(['reserve', 'goal'], 'propósito da poupança', false)) },
    { name: 'createdAt', schema: isoInstant }
];
const installmentFields = [
    { name: 'current', schema: { kind: 'number', required: true, domain: 'parcela atual, a partir de 1' } },
    { name: 'total', schema: { kind: 'number', required: true, domain: 'total de parcelas' } }
];
const transactionFields = [
    { name: 'id', schema: id },
    { name: 'date', schema: civilDate },
    { name: 'description', schema: { kind: 'string', required: true, domain: 'texto do lançamento' } },
    {
        name: 'type',
        schema: enumNode(['income', 'expense', 'transfer', 'invoice-payment', 'card-expense'], 'tipo do lançamento')
    },
    { name: 'amount', schema: money },
    { name: 'category', schema: categoryValue },
    { name: 'accountId', schema: { kind: 'string', required: true, domain: 'conta de origem' } },
    { name: 'destinationAccountId', schema: optional({ kind: 'string', required: false, domain: 'conta destino da transferência' }) },
    { name: 'cardId', schema: optional({ kind: 'string', required: false, domain: 'cartão do gasto ou do pagamento' }) },
    { name: 'invoiceReference', schema: optional(monthRef) },
    { name: 'installment', schema: optional(objectNode('parcela da compra', installmentFields, false)) },
    { name: 'installmentGroupId', schema: optional({ kind: 'string', required: false, domain: 'grupo das N parcelas' }) },
    { name: 'createdAt', schema: isoInstant }
];
const cardFields = [
    { name: 'id', schema: id },
    { name: 'name', schema: { kind: 'string', required: true, domain: 'nome do cartão' } },
    { name: 'limit', schema: money },
    { name: 'closingDay', schema: { kind: 'number', required: true, domain: 'dia de fechamento, 1-31' } },
    { name: 'dueDay', schema: { kind: 'number', required: true, domain: 'dia de vencimento, 1-31' } },
    { name: 'color', schema: { kind: 'string', required: true, domain: 'cor de exibição' } },
    { name: 'active', schema: { kind: 'boolean', required: true, domain: 'cartão em uso' } },
    { name: 'createdAt', schema: isoInstant }
];
const recurringFields = [
    { name: 'id', schema: id },
    { name: 'name', schema: { kind: 'string', required: true, domain: 'nome da recorrência' } },
    { name: 'category', schema: categoryValue },
    { name: 'type', schema: enumNode(['income', 'expense'], 'direção da recorrência') },
    { name: 'expectedAmount', schema: money },
    { name: 'dueDay', schema: { kind: 'number', required: true, domain: 'dia do vencimento, 1-31' } },
    { name: 'startsOn', schema: civilDate },
    { name: 'endsOn', schema: optional(civilDate) },
    { name: 'accountId', schema: { kind: 'string', required: true, domain: 'conta da ocorrência' } },
    { name: 'cardId', schema: optional({ kind: 'string', required: false, domain: 'cartão quando a ocorrência é gasto no cartão' }) },
    { name: 'active', schema: { kind: 'boolean', required: true, domain: 'recorrência em uso' } },
    { name: 'removedAt', schema: optional(civilDate) },
    {
        name: 'statusByMonth',
        schema: recordNode('status por YYYY-MM', enumNode(['scheduled', 'paid'], 'status do mês'))
    },
    {
        name: 'paymentsByMonth',
        schema: optional(recordNode('mês para id do lançamento de pagamento', id, false))
    },
    {
        name: 'paidOnByMonth',
        schema: optional(recordNode('mês para data civil do pagamento', civilDate, false))
    },
    {
        name: 'paidAmountByMonth',
        schema: optional(recordNode('mês para valor pago em centavos', money, false))
    },
    { name: 'createdAt', schema: isoInstant }
];
const forecastFields = [
    { name: 'id', schema: id },
    { name: 'name', schema: { kind: 'string', required: true, domain: 'nome da previsão' } },
    { name: 'amount', schema: money },
    { name: 'type', schema: enumNode(['income', 'expense'], 'direção da previsão') },
    { name: 'frequency', schema: enumNode(['once', 'daily', 'monthly'], 'frequência') },
    {
        name: 'weekdays',
        schema: optional(arrayNode('dias da semana 0-6, só no diário', { kind: 'number', required: true, domain: '0 domingo a 6 sábado' }, false))
    },
    { name: 'endsOn', schema: optional(civilDate) },
    {
        name: 'statusByDay',
        schema: optional(recordNode('dia para pago', enumNode(['paid'], 'status do dia'), false))
    },
    {
        name: 'paymentsByDay',
        schema: optional(recordNode('dia para id do lançamento', id, false))
    },
    {
        name: 'paidOnByDay',
        schema: optional(recordNode('dia para data civil do pagamento', civilDate, false))
    },
    {
        name: 'paidAmountByDay',
        schema: optional(recordNode('dia para valor pago em centavos', money, false))
    },
    {
        name: 'amountsByDay',
        schema: optional(recordNode('dia para valor sobrescrito em centavos', money, false))
    },
    {
        name: 'excludedDates',
        schema: optional(arrayNode('datas puladas', civilDate, false))
    },
    { name: 'date', schema: civilDate },
    { name: 'category', schema: optional(categoryValue) },
    { name: 'accountId', schema: optional({ kind: 'string', required: false, domain: 'conta da previsão' }) }
];
const budgetFields = [
    { name: 'category', schema: categoryValue },
    { name: 'ceiling', schema: money },
    { name: 'updatedAt', schema: optional({ ...isoInstant, required: false }) }
];
const fundMovementFields = [
    { name: 'id', schema: optional(id) },
    { name: 'date', schema: civilDate },
    { name: 'amount', schema: { kind: 'number', required: true, domain: 'centavos assinados, magnitude com kind' } },
    { name: 'kind', schema: enumNode(['accrue', 'deposit', 'spend', 'adjust'], 'direção do movimento') },
    { name: 'transactionId', schema: optional(id) },
    { name: 'note', schema: optional({ kind: 'string', required: false, domain: 'observação do movimento' }) }
];
const fundFields = [
    { name: 'id', schema: id },
    { name: 'name', schema: { kind: 'string', required: true, domain: 'nome do fundo' } },
    { name: 'category', schema: categoryValue },
    { name: 'target', schema: money },
    { name: 'due', schema: civilDate },
    { name: 'start', schema: civilDate },
    { name: 'accountId', schema: optional({ kind: 'string', required: false, domain: 'conta padrão para gastos' }) },
    { name: 'active', schema: optional({ kind: 'boolean', required: false, domain: 'fundo ativo' }) },
    { name: 'createdAt', schema: optional({ ...isoInstant, required: false }) },
    { name: 'updatedAt', schema: optional({ ...isoInstant, required: false }) },
    { name: 'movements', schema: arrayNode('movimentos do fundo', objectNode('movimento', fundMovementFields)) }
];
const reserveFields = [
    { name: 'targetMonths', schema: { kind: 'number', required: true, domain: 'meses de despesa essencial na meta' } },
    { name: 'targetDate', schema: optional(civilDate) },
    { name: 'monthlyContribution', schema: optional(money) },
    { name: 'updatedAt', schema: optional({ ...isoInstant, required: false }) }
];
const networthFields = [
    { name: 'id', schema: id },
    { name: 'name', schema: { kind: 'string', required: true, domain: 'nome do ativo' } },
    {
        name: 'kind',
        schema: enumNode(['cash', 'investment', 'property', 'vehicle', 'other'], 'classe do ativo informado')
    },
    { name: 'value', schema: money },
    { name: 'active', schema: { kind: 'boolean', required: true, domain: 'ativo entra no patrimônio' } },
    { name: 'acquiredOn', schema: optional(civilDate) },
    { name: 'note', schema: optional({ kind: 'string', required: false, domain: 'observação livre' }) }
];
const networthBreakdownFields = [
    { name: 'id', schema: id },
    { name: 'name', schema: { kind: 'string', required: true, domain: 'nome da linha' } },
    { name: 'amount', schema: { kind: 'number', required: true, domain: 'centavos assinados; passivos negativos' } },
    { name: 'side', schema: enumNode(['asset', 'liability'], 'lado do patrimônio') },
    { name: 'source', schema: enumNode(['account', 'asset', 'card', 'debt'], 'origem da linha') },
    { name: 'kind', schema: optional(enumNode(['cash', 'investment', 'property', 'vehicle', 'other'], 'classe do ativo informado', false)) }
];
const networthSnapshotFields = [
    { name: 'month', schema: monthRef },
    { name: 'asOf', schema: civilDate },
    { name: 'assets', schema: objectNode('ativos da fotografia', [
            { name: 'ledger', schema: { kind: 'number', required: true, domain: 'ativos do ledger em centavos' } },
            { name: 'manual', schema: { kind: 'number', required: true, domain: 'ativos manuais em centavos' } },
            { name: 'total', schema: { kind: 'number', required: true, domain: 'ativos totais em centavos' } }
        ]) },
    { name: 'liabilities', schema: objectNode('passivos da fotografia', [
            { name: 'cards', schema: { kind: 'number', required: true, domain: 'faturas de cartão em centavos' } },
            { name: 'debts', schema: { kind: 'number', required: true, domain: 'dívidas em centavos' } },
            { name: 'total', schema: { kind: 'number', required: true, domain: 'passivos totais em centavos' } }
        ]) },
    { name: 'net', schema: { kind: 'number', required: true, domain: 'patrimônio líquido em centavos, sinal preservado' } },
    { name: 'breakdown', schema: arrayNode('composição imutável da fotografia', objectNode('linha', networthBreakdownFields)) },
    { name: 'createdAt', schema: isoInstant }
];
const closeCategoryFields = [
    { name: 'category', schema: categoryValue },
    { name: 'planned', schema: { kind: 'number', required: true, domain: 'planejado em centavos' } },
    { name: 'actual', schema: { kind: 'number', required: true, domain: 'realizado em centavos' } },
    { name: 'variance', schema: { kind: 'number', required: true, domain: 'planejado menos realizado' } },
    { name: 'varianceBps', schema: { kind: 'number', required: true, domain: 'pontos-base, ou nulo quando planned é zero' } },
    { name: 'status', schema: enumNode(['on', 'under', 'over'], 'variação contra o planejado') },
    { name: 'plannedSource', schema: enumNode(['budget', 'recurring', 'forecast', 'mixed', 'none'], 'origem do planejado') }
];
const closeSubtotalFields = [
    { name: 'planned', schema: { kind: 'number', required: true, domain: 'planejado em centavos' } },
    { name: 'actual', schema: { kind: 'number', required: true, domain: 'realizado em centavos' } }
];
const closeSubtotalsFields = [
    { name: 'cash', schema: objectNode('subtotal de caixa', closeSubtotalFields) },
    { name: 'card', schema: objectNode('subtotal de cartão', closeSubtotalFields) },
    { name: 'total', schema: objectNode('subtotal total', closeSubtotalFields) }
];
const closeCycleFields = [
    { name: 'start', schema: civilDate },
    { name: 'end', schema: civilDate }
];
const closeWarningFields = [
    { name: 'code', schema: { kind: 'string', required: true, domain: 'código do aviso, por exemplo month_open' } }
];
const closeTransactionFields = [
    { name: 'id', schema: id },
    { name: 'date', schema: civilDate },
    { name: 'amount', schema: { kind: 'number', required: true, domain: 'valor em centavos' } },
    { name: 'description', schema: { kind: 'string', required: true, domain: 'descrição do lançamento' } },
    { name: 'source', schema: enumNode(['transaction', 'recurring', 'forecast'], 'origem do item') },
    { name: 'category', schema: categoryValue }
];
const closeCommitmentFields = [
    { name: 'id', schema: id },
    { name: 'date', schema: civilDate },
    { name: 'amount', schema: { kind: 'number', required: true, domain: 'valor em centavos' } },
    { name: 'name', schema: { kind: 'string', required: true, domain: 'nome do item em aberto' } },
    { name: 'source', schema: enumNode(['transaction', 'recurring', 'forecast'], 'origem do item') },
    { name: 'category', schema: categoryValue }
];
const closeFields = [
    { name: 'month', schema: monthRef },
    { name: 'cycle', schema: objectNode('intervalo civil do ciclo', closeCycleFields) },
    { name: 'basis', schema: { kind: 'string', required: true, domain: 'cash, card ou all' } },
    { name: 'status', schema: enumNode(['provisional', 'closed'], 'estado do fechamento') },
    { name: 'planned', schema: { kind: 'number', required: true, domain: 'planejado em centavos' } },
    { name: 'actual', schema: { kind: 'number', required: true, domain: 'realizado em centavos' } },
    { name: 'variance', schema: { kind: 'number', required: true, domain: 'planejado menos realizado' } },
    { name: 'varianceBps', schema: { kind: 'number', required: true, domain: 'pontos-base, ou nulo quando planned é zero' } },
    {
        name: 'categories',
        schema: arrayNode('variação por categoria', objectNode('linha do fechamento', closeCategoryFields))
    },
    { name: 'subtotals', schema: objectNode('subtotais de caixa, cartão e total', closeSubtotalsFields) },
    { name: 'note', schema: optional({ kind: 'string', required: false, domain: 'nota livre ou nula' }) },
    { name: 'openCommitments', schema: { kind: 'number', required: true, domain: 'comprometido ainda aberto em centavos' } },
    { name: 'warnings', schema: arrayNode('avisos do fechamento', objectNode('aviso', closeWarningFields)) },
    { name: 'closedAt', schema: optional(isoInstant) },
    { name: 'transactions', schema: optional(arrayNode('itens realizados', objectNode('lançamento do fechamento', closeTransactionFields), false)) },
    { name: 'commitments', schema: optional(arrayNode('itens em aberto', objectNode('compromisso do fechamento', closeCommitmentFields), false)) }
];
const rolloverMonthFields = [
    { name: 'month', schema: monthRef },
    { name: 'spent', schema: { kind: 'number', required: true, domain: 'gasto de caixa no mês' } },
    { name: 'committed', schema: { kind: 'number', required: true, domain: 'comprometido até o fim do ciclo' } }
];
const rolloverSweepFields = [
    { name: 'month', schema: monthRef },
    { name: 'amount', schema: { kind: 'number', required: true, domain: 'centavos varridos, inteiro não negativo' } },
    { name: 'transactionId', schema: optional(id) }
];
const rolloverFields = [
    { name: 'category', schema: categoryValue },
    { name: 'mode', schema: enumNode(['none', 'surplus', 'full'], 'modo do envelope') },
    { name: 'baseCeiling', schema: money },
    { name: 'cap', schema: optional(money) },
    {
        name: 'reserveAccountId',
        schema: optional({ kind: 'string', required: false, domain: 'conta reserva destino da varredura' })
    },
    { name: 'startMonth', schema: monthRef },
    { name: 'history', schema: arrayNode('meses da janela', objectNode('mês do rollover', rolloverMonthFields)) },
    { name: 'sweeps', schema: optional(arrayNode('varreduras já feitas', objectNode('varredura', rolloverSweepFields), false)) }
];
const debtPlanFields = [
    { name: 'id', schema: id },
    { name: 'name', schema: { kind: 'string', required: true, domain: 'nome da dívida' } },
    { name: 'balance', schema: money },
    { name: 'monthlyRateBps', schema: { kind: 'number', required: true, domain: 'taxa mensal em pontos-base' } },
    { name: 'minimumPayment', schema: money },
    { name: 'active', schema: optional({ kind: 'boolean', required: false, domain: 'dívida ativa no plano' }) },
    { name: 'dueDay', schema: optional({ kind: 'number', required: false, domain: 'dia de vencimento, 1-31 (informativo)' }) },
    { name: 'recurringId', schema: optional({ kind: 'string', required: false, domain: 'recorrência vinculada' }) }
];
const categoryFields = [
    { name: 'value', schema: categoryValue },
    { name: 'label', schema: optional({ kind: 'string', required: false, domain: 'rótulo exibido da categoria' }) },
    {
        name: 'flow',
        schema: arrayNode('fluxos em que a categoria aparece', enumNode(['income', 'expense'], 'fluxo'))
    },
    { name: 'group', schema: optional(enumNode(['debt'], 'grupo opcional', false)) },
    { name: 'builtin', schema: { kind: 'boolean', required: true, domain: 'categoria embutida do catálogo' } }
];
export const DOCUMENT_SCHEMA = objectNode('documento v27', [
    {
        name: 'version',
        schema: { kind: 'const', required: true, domain: 'versão do formato', constValue: DOCUMENT_VERSION }
    },
    { name: 'settings', schema: objectNode('configuração', settingsFields) },
    { name: 'accounts', schema: arrayNode('contas', objectNode('conta', accountFields)) },
    { name: 'transactions', schema: arrayNode('lançamentos', objectNode('lançamento', transactionFields)) },
    { name: 'cards', schema: arrayNode('cartões', objectNode('cartão', cardFields)) },
    { name: 'recurrings', schema: arrayNode('recorrências', objectNode('recorrência', recurringFields)) },
    { name: 'forecasts', schema: arrayNode('previsões', objectNode('previsão', forecastFields)) },
    { name: 'budgets', schema: arrayNode('tetos por categoria', objectNode('teto', budgetFields)) },
    { name: 'funds', schema: arrayNode('fundos de despesa irregular', objectNode('fundo', fundFields)) },
    { name: 'reserves', schema: arrayNode('metas de cobertura da reserva', objectNode('meta', reserveFields)) },
    { name: 'networth', schema: arrayNode('ativos manuais do patrimônio', objectNode('ativo', networthFields)) },
    { name: 'networthSnapshots', schema: arrayNode('fotografias mensais do patrimônio', objectNode('fotografia', networthSnapshotFields)) },
    { name: 'closes', schema: arrayNode('fechamentos mensais', objectNode('fechamento', closeFields)) },
    { name: 'rollovers', schema: arrayNode('envelopes de rollover', objectNode('envelope', rolloverFields)) },
    { name: 'debtPlans', schema: arrayNode('dívidas do plano de quitação', objectNode('dívida planejada', debtPlanFields)) },
    { name: 'categories', schema: arrayNode('catálogo em vigor', objectNode('categoria', categoryFields)) }
]);
export function emptyDocument() {
    return {
        version: DOCUMENT_VERSION,
        settings: {
            currency: 'BRL',
            split: { general: 70, debts: 20, reserve: 10 },
            safetyMargin: 10000,
            installments: 'block'
        },
        accounts: [],
        transactions: [],
        cards: [],
        recurrings: [],
        forecasts: [],
        budgets: [],
        funds: [],
        reserves: [],
        networth: [],
        networthSnapshots: [],
        closes: [],
        rollovers: [],
        debtPlans: [],
        categories: []
    };
}
export function renderDocumentMarkdown() {
    const lines = [
        '# Documento v27',
        '',
        'O arquivo de exportação nesta versão usa as chaves em inglês listadas abaixo. Um arquivo antigo sobe até aqui pela escada em `src/document/migrate.ts`.',
        '',
        'A ordem das chaves, na raiz e em cada objeto, é a desta lista. O `JSON.stringify` é compacto. Em mapa de chave livre (`statusByMonth` e os outros iguais), as chaves saem em ordem lexicográfica.',
        '',
        'Quando o arquivo vem da v18, `budgets`, `funds`, `reserves`, `networth`, `networthSnapshots`, `closes`, `rollovers`, `debtPlans` e `categories` chegam como lista vazia. `networthSnapshots` guarda as fotografias e a composição imutável por mês. A variação usa a função `netWorthChange` com fotografias escolhidas pelo cliente.',
        '',
        'Na migração, `historicoSimulacoes` da v18 passa a `forecasts`. A v19 grava só `forecasts`. A v20 acrescenta `settings.installments` com padrão `block`, `forecasts[].accountId` e `budgets[].updatedAt`, todos preenchidos quando ausentes. A v21 acrescenta `categories[].label`, opcional. A v22 acrescenta `rollovers[].reserveAccountId` e `rollovers[].sweeps`, opcionais. A v23 acrescenta conta padrão, atividade, carimbos e movimentos identificados aos fundos. A v24 acrescenta atividade, vencimento informativo e recorrência opcional a `debtPlans`. A v25 acrescenta prazo, aporte mensal e carimbo às metas de `reserves`. A v26 acrescenta metadados opcionais aos ativos e as fotografias mensais de patrimônio. A v27 amplia os fechamentos mensais com status, subtotais, nota, itens e campos por categoria.',
        ''
    ];
    writeFields(lines, DOCUMENT_SCHEMA.fields ?? [], 2);
    return `${lines.join('\n').replace(/\n+$/, '')}\n`;
}
function writeNode(lines, node, depth) {
    if (node.kind === 'object' && node.fields)
        writeFields(lines, node.fields, depth);
}
function writeFields(lines, fields, depth) {
    for (const field of fields) {
        const required = field.schema.required ? 'Obrigatório' : 'Opcional';
        lines.push(`${'#'.repeat(Math.min(depth, 6))} \`${field.name}\``);
        lines.push('');
        const domain = field.schema.domain.replace(/^./, (letter) => letter.toUpperCase());
        lines.push(`${shape(field.schema)}. ${required}. ${domain}.`);
        lines.push('');
        if (field.schema.kind === 'object' && field.schema.fields) {
            writeNode(lines, field.schema, depth + 1);
        }
        else if (field.schema.kind === 'array' && field.schema.items?.kind === 'object') {
            writeNode(lines, field.schema.items, depth + 1);
        }
        else if (field.schema.kind === 'record' && field.schema.recordValues?.kind === 'object') {
            writeNode(lines, field.schema.recordValues, depth + 1);
        }
    }
}
function shape(node) {
    if (node.kind === 'enum' && node.values)
        return `Um de: ${node.values.join(', ')}`;
    if (node.kind === 'const')
        return `Sempre ${String(node.constValue)}`;
    if (node.kind === 'array')
        return `Lista de ${node.items ? shape(node.items).toLowerCase() : 'itens'}`;
    if (node.kind === 'record')
        return `Mapa de ${node.recordValues ? shape(node.recordValues).toLowerCase() : 'valores'}`;
    if (node.kind === 'object')
        return 'Objeto';
    if (node.kind === 'number')
        return 'Número';
    if (node.kind === 'string')
        return 'Texto';
    if (node.kind === 'boolean')
        return 'Booleano';
    if (node.kind === 'null')
        return 'Número ou nulo';
    return node.kind;
}
export function validateDocument(document) {
    if (document.version !== DOCUMENT_VERSION)
        return false;
    for (const key of DOCUMENT_KEYS) {
        if (!(key in document))
            return false;
    }
    return true;
}
//# sourceMappingURL=schema.js.map