# financeiro-sdk

Contexto de domínio do planejamento financeiro, sem banco e sem interface.

O primeiro contexto é o ledger. O lançamento é o registro. O saldo se calcula a partir dele. Quem grava é o host: PostgreSQL no backend, SQLite no CLI, localStorage no site.

O SDK recebe objetos e devolve objetos. Valores monetários entram e saem em centavos (inteiros). Datas civis são `YYYY-MM-DD`. Falha de domínio sai como `DomainError` com `code`. Relógio, sorte e I/O ficam no host. `CONTRACT` é 4; `REQUIREMENTS` lista os comportamentos cobertos. `conformance(ids)` diz o que ainda falta cobrir.

```ts
import {
	CONTRACT,
	REQUIREMENTS,
	conformance,
	registerTransaction,
	resolveCycle
} from 'financeiro-sdk';
```

## O que o host faz

Persistir contas, lançamentos, cartões, recorrências, previsões, tetos, fundos e o documento. Implementar `LedgerRepository`, `IdGenerator` e, no arquivo versionado, `DocumentStore` (`read` / `write` / `remove`). Passar `today` / `asOf` em toda consulta que depende de “agora”.

## Mapa para integração

Cada id de `REQUIREMENTS` aponta para o que a integração chama. Nomes em inglês; comentários no código em português.

### ledger

Razão: registrar, listar, saldo e remover.

- `registerTransaction`, `recordEntry`, `removeTransaction`, `listTransactions`
- `queryBalances`, `calculateBalances`
- `sortEntries`, `searchEntries`, `filterByMonth`, `filterByType`, `isIncome`, `isExpense`
- tipos: `Account`, `Transaction`, `Balances`, `TransactionInput`
- valores: `Money`, `CivilDate`

Abertura de conta: `openAccount`, `purposeSavings`, `linkedSavings`.

### calendar

Datas civis, sem `Date` de relógio.

- `utcDate`, `parts`, `advanceMonth`, `previousMonth`, `addDays`
- `lastDayOfMonth`, `daysInMonth`, `monthsBetween`, `daysBetween`, `daysApart`, `daysUntil`
- `clampDate`, `weekday`, `weekMonday`, `billingDays`

### errors

`DomainError` e `DomainErrorCode`. Códigos atuais: `installment_ids_missing`, `invalid_amount`, `settings_sum_invalid`, `unknown_category`, `invalid_category`, `category_in_use`, `invalid_civil_date`.

### cycle

Ciclo de salário: abre no salário e fecha na véspera do próximo.

- `resolveCycle`, `salaryCalendar`, `salaryDatesInMonth`
- `baseIncome`, `openingIncome`, `nextSalaryDate`, `cardWindow`

### band

Faixa de consumo e comprometido (`cash` ou `cash+card`).

- `BAND_CATEGORIES`, `bandCategories`, `isBandCategory`
- `collectRealized`, `collectCommitted`

### budget

Teto por categoria. Status: `ok` | `near` | `over` (`CEILING_NEAR_PERCENT` = 90).

- `categoryConsumption`, `unbudgetedCategories`
- `budgetSummary`, `budgetText`, `budgetStatus`

### rollover

Envelope que carrega sobra ou estouro para o mês seguinte (`none` | `surplus` | `full`).

- `rolloverBalance`, `sweepAmount`

### balance-after

Saldo de caixa depois de cada lançamento. Linha de cartão e poupança devolve `null`; `availableBalanceDelta` usa 0 no lugar.

- `balanceAfterEach`, `availableBalanceDelta`

### card-competence

Fatura pela competência (fechamento / vencimento), não pelo dia da compra.

- `createCard`, `registerPurchase`, `registerInstallmentPurchase`, `payInvoice`, `generateInvoice`, `generateSummary`
- `invoiceDueInMonth`, `cardUsage`, `dueDateFor`, `invoiceReferenceFor`

### card-installment

Parcelas no ciclo pela `invoiceReference`.

- `installmentImpact`
- `registerOngoingInstallments`

### recurring-occurrence

Recorrência mensal só no dia que existe no mês e dentro da vigência.

- `createRecurring`, `occurrenceDate`, `appliesInMonth`, `pendingInMonth`, `statusInMonth`
- `dayExistsInMonth`

### forecast

Previsão na frequência. Dia pago continua na série; dia excluído some.

- `occursInMonth`, `occursOnDay`, `countsInProjection`, `amountOnDay`
- `markDayPaid`, `excludeOccurrence`, `setDayAmount`, `applyToSeries`

### projection

Série diária de caixa: lançamentos, fatura no vencimento, recorrência e previsão.

- `projectBalance`, `summarizeFlow`, `availableBalanceUntil`
- `invoiceEvents`, `nextRelevantIncome`, `crunchDate`
- `dailySpendLimit`, `sustainableDailyLimit`, `applyHypotheticalSpend`

### debt-plan

Simulação avalanche / snowball. Taxa mensal em pontos-base.

- `simulatePayoff`

Contas a pagar do mês (recorrência, previsão, fatura, lançamento): `debtUsage`, `projectDebtCost`. Rateio da renda: `calculateSplit`, `projectedIncome`, `accumulatedReserve`.

### limit

Limite diário bruto e líquido. Excesso de dívida e de aporte desconta a sobra; o piso é zero.

- `bucket`, `dailyLimit`, `excess`, `netLimit`, `limitWarnings`

### week

Janela da semana (`cycle` ou `mon`) e regra da sobra (`WEEKLY_THRESHOLD` = 7000).

- `weekBounds`, `overtakeRule`

### fund

Provisão para despesa irregular. Saldo derivado dos movimentos.

- `fundAccrual`, `fundSpend`, `possibleDuplicate`

### reserve

Custo essencial médio e cobertura em meses de reserva.

- `ESSENTIAL_CATEGORIES`, `essentialMonthly`, `coverage`

### categories

Catálogo em inglês. Embutidas não saem; personalizada entra com `addCategory`.

- `CATEGORIES`, `listCategories`, `categoriesByFlow`, `isDebt`
- `addCategory`, `renameCategory`, `removeCategory`

### paid-on

Data real do pagamento na ocorrência.

- `markPaid`, `markScheduled`, `unlinkPayment`, `linkUniquePayments`

### recurring-edit

Reajuste preserva o histórico de pagamento. Remoção avisa pendência no mês.

- `editRecurring`, `removeRecurring`

### networth

Fotografia: caixa do razão + ativos manuais + passivo da fatura que vence no mês de `today`.

- `netWorth`, `netWorthChange`

### runway

Menor saldo da projeção, dias até a margem e custo fixo diário (`essentialMonthly / 30`).

- `runway` (entrada: `projectBalance` + `essentialMonthly`)

### close

Fechamento do mês: teto contra realizado por categoria. `closedAt` fica no cliente.

- `closeMonth` (`basis`: `cash` | `card` | `all`; `cycle`: `month` | `salary`)

### document

Arquivo v19, escada 1–19 e porta de persistência. Esquema em [docs/document-v19.md](docs/document-v19.md).

- `readDocument`, `writeDocument`, `serializeDocument`, `migrateDocument`
- `emptyDocument`, `validateDocument`, `renderDocumentMarkdown`
- `DOCUMENT_VERSION`, `DOCUMENT_KEYS`, `DOCUMENT_SCHEMA`

O host implementa `DocumentStore`. `NetWorthAsset` do barrel é o do patrimônio. `CloseWarning` do barrel é o do fechamento (`month_open`). O aviso persistido no documento é `{ code: string }` em `document/schema`.

## Fora de um id, usados junto

- `validateSettings` — `split.general + debts + reserve` tem que somar 100
- `usageState` / `balanceState` — verde / amarelo / vermelho
