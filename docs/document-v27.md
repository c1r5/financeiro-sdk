# Documento v27

O arquivo de exportação nesta versão usa as chaves em inglês listadas abaixo. Um arquivo antigo sobe até aqui pela escada em `src/document/migrate.ts`.

A ordem das chaves, na raiz e em cada objeto, é a desta lista. O `JSON.stringify` é compacto. Em mapa de chave livre (`statusByMonth` e os outros iguais), as chaves saem em ordem lexicográfica.

Quando o arquivo vem da v18, `budgets`, `funds`, `reserves`, `networth`, `networthSnapshots`, `closes`, `rollovers`, `debtPlans` e `categories` chegam como lista vazia. `networthSnapshots` guarda as fotografias e a composição imutável por mês. A variação usa a função `netWorthChange` com fotografias escolhidas pelo cliente.

Na migração, `historicoSimulacoes` da v18 passa a `forecasts`. A v19 grava só `forecasts`. A v20 acrescenta `settings.installments` com padrão `block`, `forecasts[].accountId` e `budgets[].updatedAt`, todos preenchidos quando ausentes. A v21 acrescenta `categories[].label`, opcional. A v22 acrescenta `rollovers[].reserveAccountId` e `rollovers[].sweeps`, opcionais. A v23 acrescenta conta padrão, atividade, carimbos e movimentos identificados aos fundos. A v24 acrescenta atividade, vencimento informativo e recorrência opcional a `debtPlans`. A v25 acrescenta prazo, aporte mensal e carimbo às metas de `reserves`. A v26 acrescenta metadados opcionais aos ativos e as fotografias mensais de patrimônio. A v27 amplia os fechamentos mensais com status, subtotais, nota, itens e campos por categoria.

## `version`

Sempre 27. Obrigatório. Versão do formato.

## `settings`

Objeto. Obrigatório. Configuração.

### `currency`

Texto. Obrigatório. Código da moeda, hoje só BRL.

### `split`

Objeto. Obrigatório. Divisão da renda, soma 100.

#### `general`

Número. Obrigatório. Percentual da faixa geral.

#### `debts`

Número. Obrigatório. Percentual da faixa de dívidas.

#### `reserve`

Número. Obrigatório. Percentual da faixa de reserva.

### `safetyMargin`

Número. Obrigatório. Centavos, inteiro não negativo.

### `installments`

Um de: warn, block. Obrigatório. Política de parcelamento.

## `accounts`

Lista de objeto. Obrigatório. Contas.

### `id`

Texto. Obrigatório. Identificador estável.

### `type`

Um de: checking, savings. Obrigatório. Tipo da conta.

### `name`

Texto. Obrigatório. Nome da instituição.

### `description`

Texto. Obrigatório. Descrição livre.

### `openingBalance`

Número. Obrigatório. Centavos, inteiro não negativo.

### `active`

Booleano. Obrigatório. Conta em uso.

### `linkedAccountId`

Texto. Opcional. Corrente vinculada da poupança.

### `category`

Um de: reserve, goal. Opcional. Propósito da poupança.

### `createdAt`

Texto. Obrigatório. Instante ISO-8601.

## `transactions`

Lista de objeto. Obrigatório. Lançamentos.

### `id`

Texto. Obrigatório. Identificador estável.

### `date`

Texto. Obrigatório. Data civil YYYY-MM-DD.

### `description`

Texto. Obrigatório. Texto do lançamento.

### `type`

Um de: income, expense, transfer, invoice-payment, card-expense. Obrigatório. Tipo do lançamento.

### `amount`

Número. Obrigatório. Centavos, inteiro não negativo.

### `category`

Texto. Obrigatório. Identificador de categoria no catálogo em vigor.

### `accountId`

Texto. Obrigatório. Conta de origem.

### `destinationAccountId`

Texto. Opcional. Conta destino da transferência.

### `cardId`

Texto. Opcional. Cartão do gasto ou do pagamento.

### `invoiceReference`

Texto. Opcional. Mês YYYY-MM.

### `installment`

Objeto. Opcional. Parcela da compra.

#### `current`

Número. Obrigatório. Parcela atual, a partir de 1.

#### `total`

Número. Obrigatório. Total de parcelas.

### `installmentGroupId`

Texto. Opcional. Grupo das N parcelas.

### `createdAt`

Texto. Obrigatório. Instante ISO-8601.

## `cards`

Lista de objeto. Obrigatório. Cartões.

### `id`

Texto. Obrigatório. Identificador estável.

### `name`

Texto. Obrigatório. Nome do cartão.

### `limit`

Número. Obrigatório. Centavos, inteiro não negativo.

### `closingDay`

Número. Obrigatório. Dia de fechamento, 1-31.

### `dueDay`

Número. Obrigatório. Dia de vencimento, 1-31.

### `color`

Texto. Obrigatório. Cor de exibição.

### `active`

Booleano. Obrigatório. Cartão em uso.

### `createdAt`

Texto. Obrigatório. Instante ISO-8601.

## `recurrings`

Lista de objeto. Obrigatório. Recorrências.

### `id`

Texto. Obrigatório. Identificador estável.

### `name`

Texto. Obrigatório. Nome da recorrência.

### `category`

Texto. Obrigatório. Identificador de categoria no catálogo em vigor.

### `type`

Um de: income, expense. Obrigatório. Direção da recorrência.

### `expectedAmount`

Número. Obrigatório. Centavos, inteiro não negativo.

### `dueDay`

Número. Obrigatório. Dia do vencimento, 1-31.

### `startsOn`

Texto. Obrigatório. Data civil YYYY-MM-DD.

### `endsOn`

Texto. Opcional. Data civil YYYY-MM-DD.

### `accountId`

Texto. Obrigatório. Conta da ocorrência.

### `cardId`

Texto. Opcional. Cartão quando a ocorrência é gasto no cartão.

### `active`

Booleano. Obrigatório. Recorrência em uso.

### `removedAt`

Texto. Opcional. Data civil YYYY-MM-DD.

### `statusByMonth`

Mapa de um de: scheduled, paid. Obrigatório. Status por YYYY-MM.

### `paymentsByMonth`

Mapa de texto. Opcional. Mês para id do lançamento de pagamento.

### `paidOnByMonth`

Mapa de texto. Opcional. Mês para data civil do pagamento.

### `paidAmountByMonth`

Mapa de número. Opcional. Mês para valor pago em centavos.

### `createdAt`

Texto. Obrigatório. Instante ISO-8601.

## `forecasts`

Lista de objeto. Obrigatório. Previsões.

### `id`

Texto. Obrigatório. Identificador estável.

### `name`

Texto. Obrigatório. Nome da previsão.

### `amount`

Número. Obrigatório. Centavos, inteiro não negativo.

### `type`

Um de: income, expense. Obrigatório. Direção da previsão.

### `frequency`

Um de: once, daily, monthly. Obrigatório. Frequência.

### `weekdays`

Lista de número. Opcional. Dias da semana 0-6, só no diário.

### `endsOn`

Texto. Opcional. Data civil YYYY-MM-DD.

### `statusByDay`

Mapa de um de: paid. Opcional. Dia para pago.

### `paymentsByDay`

Mapa de texto. Opcional. Dia para id do lançamento.

### `paidOnByDay`

Mapa de texto. Opcional. Dia para data civil do pagamento.

### `paidAmountByDay`

Mapa de número. Opcional. Dia para valor pago em centavos.

### `amountsByDay`

Mapa de número. Opcional. Dia para valor sobrescrito em centavos.

### `excludedDates`

Lista de texto. Opcional. Datas puladas.

### `date`

Texto. Obrigatório. Data civil YYYY-MM-DD.

### `category`

Texto. Opcional. Identificador de categoria no catálogo em vigor.

### `accountId`

Texto. Opcional. Conta da previsão.

## `budgets`

Lista de objeto. Obrigatório. Tetos por categoria.

### `category`

Texto. Obrigatório. Identificador de categoria no catálogo em vigor.

### `ceiling`

Número. Obrigatório. Centavos, inteiro não negativo.

### `updatedAt`

Texto. Opcional. Instante ISO-8601.

## `funds`

Lista de objeto. Obrigatório. Fundos de despesa irregular.

### `id`

Texto. Obrigatório. Identificador estável.

### `name`

Texto. Obrigatório. Nome do fundo.

### `category`

Texto. Obrigatório. Identificador de categoria no catálogo em vigor.

### `target`

Número. Obrigatório. Centavos, inteiro não negativo.

### `due`

Texto. Obrigatório. Data civil YYYY-MM-DD.

### `start`

Texto. Obrigatório. Data civil YYYY-MM-DD.

### `accountId`

Texto. Opcional. Conta padrão para gastos.

### `active`

Booleano. Opcional. Fundo ativo.

### `createdAt`

Texto. Opcional. Instante ISO-8601.

### `updatedAt`

Texto. Opcional. Instante ISO-8601.

### `movements`

Lista de objeto. Obrigatório. Movimentos do fundo.

#### `id`

Texto. Opcional. Identificador estável.

#### `date`

Texto. Obrigatório. Data civil YYYY-MM-DD.

#### `amount`

Número. Obrigatório. Centavos assinados, magnitude com kind.

#### `kind`

Um de: accrue, deposit, spend, adjust. Obrigatório. Direção do movimento.

#### `transactionId`

Texto. Opcional. Identificador estável.

#### `note`

Texto. Opcional. Observação do movimento.

## `reserves`

Lista de objeto. Obrigatório. Metas de cobertura da reserva.

### `targetMonths`

Número. Obrigatório. Meses de despesa essencial na meta.

### `targetDate`

Texto. Opcional. Data civil YYYY-MM-DD.

### `monthlyContribution`

Número. Opcional. Centavos, inteiro não negativo.

### `updatedAt`

Texto. Opcional. Instante ISO-8601.

## `networth`

Lista de objeto. Obrigatório. Ativos manuais do patrimônio.

### `id`

Texto. Obrigatório. Identificador estável.

### `name`

Texto. Obrigatório. Nome do ativo.

### `kind`

Um de: cash, investment, property, vehicle, other. Obrigatório. Classe do ativo informado.

### `value`

Número. Obrigatório. Centavos, inteiro não negativo.

### `active`

Booleano. Obrigatório. Ativo entra no patrimônio.

### `acquiredOn`

Texto. Opcional. Data civil YYYY-MM-DD.

### `note`

Texto. Opcional. Observação livre.

## `networthSnapshots`

Lista de objeto. Obrigatório. Fotografias mensais do patrimônio.

### `month`

Texto. Obrigatório. Mês YYYY-MM.

### `asOf`

Texto. Obrigatório. Data civil YYYY-MM-DD.

### `assets`

Objeto. Obrigatório. Ativos da fotografia.

#### `ledger`

Número. Obrigatório. Ativos do ledger em centavos.

#### `manual`

Número. Obrigatório. Ativos manuais em centavos.

#### `total`

Número. Obrigatório. Ativos totais em centavos.

### `liabilities`

Objeto. Obrigatório. Passivos da fotografia.

#### `cards`

Número. Obrigatório. Faturas de cartão em centavos.

#### `debts`

Número. Obrigatório. Dívidas em centavos.

#### `total`

Número. Obrigatório. Passivos totais em centavos.

### `net`

Número. Obrigatório. Patrimônio líquido em centavos, sinal preservado.

### `breakdown`

Lista de objeto. Obrigatório. Composição imutável da fotografia.

#### `id`

Texto. Obrigatório. Identificador estável.

#### `name`

Texto. Obrigatório. Nome da linha.

#### `amount`

Número. Obrigatório. Centavos assinados; passivos negativos.

#### `side`

Um de: asset, liability. Obrigatório. Lado do patrimônio.

#### `source`

Um de: account, asset, card, debt. Obrigatório. Origem da linha.

#### `kind`

Um de: cash, investment, property, vehicle, other. Opcional. Classe do ativo informado.

### `createdAt`

Texto. Obrigatório. Instante ISO-8601.

## `closes`

Lista de objeto. Obrigatório. Fechamentos mensais.

### `month`

Texto. Obrigatório. Mês YYYY-MM.

### `cycle`

Objeto. Obrigatório. Intervalo civil do ciclo.

#### `start`

Texto. Obrigatório. Data civil YYYY-MM-DD.

#### `end`

Texto. Obrigatório. Data civil YYYY-MM-DD.

### `basis`

Texto. Obrigatório. Cash, card ou all.

### `status`

Um de: provisional, closed. Obrigatório. Estado do fechamento.

### `planned`

Número. Obrigatório. Planejado em centavos.

### `actual`

Número. Obrigatório. Realizado em centavos.

### `variance`

Número. Obrigatório. Planejado menos realizado.

### `varianceBps`

Número. Obrigatório. Pontos-base, ou nulo quando planned é zero.

### `categories`

Lista de objeto. Obrigatório. Variação por categoria.

#### `category`

Texto. Obrigatório. Identificador de categoria no catálogo em vigor.

#### `planned`

Número. Obrigatório. Planejado em centavos.

#### `actual`

Número. Obrigatório. Realizado em centavos.

#### `variance`

Número. Obrigatório. Planejado menos realizado.

#### `varianceBps`

Número. Obrigatório. Pontos-base, ou nulo quando planned é zero.

#### `status`

Um de: on, under, over. Obrigatório. Variação contra o planejado.

#### `plannedSource`

Um de: budget, recurring, forecast, mixed, none. Obrigatório. Origem do planejado.

### `subtotals`

Objeto. Obrigatório. Subtotais de caixa, cartão e total.

#### `cash`

Objeto. Obrigatório. Subtotal de caixa.

##### `planned`

Número. Obrigatório. Planejado em centavos.

##### `actual`

Número. Obrigatório. Realizado em centavos.

#### `card`

Objeto. Obrigatório. Subtotal de cartão.

##### `planned`

Número. Obrigatório. Planejado em centavos.

##### `actual`

Número. Obrigatório. Realizado em centavos.

#### `total`

Objeto. Obrigatório. Subtotal total.

##### `planned`

Número. Obrigatório. Planejado em centavos.

##### `actual`

Número. Obrigatório. Realizado em centavos.

### `note`

Texto. Opcional. Nota livre ou nula.

### `openCommitments`

Número. Obrigatório. Comprometido ainda aberto em centavos.

### `warnings`

Lista de objeto. Obrigatório. Avisos do fechamento.

#### `code`

Texto. Obrigatório. Código do aviso, por exemplo month_open.

### `closedAt`

Texto. Opcional. Instante ISO-8601.

### `transactions`

Lista de objeto. Opcional. Itens realizados.

#### `id`

Texto. Obrigatório. Identificador estável.

#### `date`

Texto. Obrigatório. Data civil YYYY-MM-DD.

#### `amount`

Número. Obrigatório. Valor em centavos.

#### `description`

Texto. Obrigatório. Descrição do lançamento.

#### `source`

Um de: transaction, recurring, forecast. Obrigatório. Origem do item.

#### `category`

Texto. Obrigatório. Identificador de categoria no catálogo em vigor.

### `commitments`

Lista de objeto. Opcional. Itens em aberto.

#### `id`

Texto. Obrigatório. Identificador estável.

#### `date`

Texto. Obrigatório. Data civil YYYY-MM-DD.

#### `amount`

Número. Obrigatório. Valor em centavos.

#### `name`

Texto. Obrigatório. Nome do item em aberto.

#### `source`

Um de: transaction, recurring, forecast. Obrigatório. Origem do item.

#### `category`

Texto. Obrigatório. Identificador de categoria no catálogo em vigor.

## `rollovers`

Lista de objeto. Obrigatório. Envelopes de rollover.

### `category`

Texto. Obrigatório. Identificador de categoria no catálogo em vigor.

### `mode`

Um de: none, surplus, full. Obrigatório. Modo do envelope.

### `baseCeiling`

Número. Obrigatório. Centavos, inteiro não negativo.

### `cap`

Número. Opcional. Centavos, inteiro não negativo.

### `reserveAccountId`

Texto. Opcional. Conta reserva destino da varredura.

### `startMonth`

Texto. Obrigatório. Mês YYYY-MM.

### `history`

Lista de objeto. Obrigatório. Meses da janela.

#### `month`

Texto. Obrigatório. Mês YYYY-MM.

#### `spent`

Número. Obrigatório. Gasto de caixa no mês.

#### `committed`

Número. Obrigatório. Comprometido até o fim do ciclo.

### `sweeps`

Lista de objeto. Opcional. Varreduras já feitas.

#### `month`

Texto. Obrigatório. Mês YYYY-MM.

#### `amount`

Número. Obrigatório. Centavos varridos, inteiro não negativo.

#### `transactionId`

Texto. Opcional. Identificador estável.

## `debtPlans`

Lista de objeto. Obrigatório. Dívidas do plano de quitação.

### `id`

Texto. Obrigatório. Identificador estável.

### `name`

Texto. Obrigatório. Nome da dívida.

### `balance`

Número. Obrigatório. Centavos, inteiro não negativo.

### `monthlyRateBps`

Número. Obrigatório. Taxa mensal em pontos-base.

### `minimumPayment`

Número. Obrigatório. Centavos, inteiro não negativo.

### `active`

Booleano. Opcional. Dívida ativa no plano.

### `dueDay`

Número. Opcional. Dia de vencimento, 1-31 (informativo).

### `recurringId`

Texto. Opcional. Recorrência vinculada.

## `categories`

Lista de objeto. Obrigatório. Catálogo em vigor.

### `value`

Texto. Obrigatório. Identificador de categoria no catálogo em vigor.

### `label`

Texto. Opcional. Rótulo exibido da categoria.

### `flow`

Lista de um de: income, expense. Obrigatório. Fluxos em que a categoria aparece.

### `group`

Um de: debt. Opcional. Grupo opcional.

### `builtin`

Booleano. Obrigatório. Categoria embutida do catálogo.
