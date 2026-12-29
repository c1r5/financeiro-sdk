# financeiro-sdk

Contexto de domínio do planejamento financeiro, com persistência opcional.

O primeiro contexto é o ledger. O lançamento é o registro. O saldo se calcula a partir dele. O SDK recebe objetos e devolve objetos: valores monetários em centavos (inteiros), datas civis em `YYYY-MM-DD`, falha de domínio como `DomainError` com `code`. Relógio e sorte ficam no host. `CONTRACT` é 12; `REQUIREMENTS` lista os comportamentos cobertos. `conformance(ids)` diz o que ainda falta cobrir.

A persistência vem em duas entradas:

- `financeiro-sdk` — domínio puro, sem I/O. Importar daqui não carrega runtime.
- `financeiro-sdk/sqlite` — a estratégia SQLite, com `bun:sqlite` como driver padrão.

```ts
import { exportDocument, registerTransaction, resolveCycle } from 'financeiro-sdk';
import { openSqliteStorage, sqliteStrategy } from 'financeiro-sdk/sqlite';
```

## Persistência

`Storage` é a porta agregada. Ela reúne `ledger`, `settings`, `cards`, `recurrings`, `forecasts`, `budgets`, `funds`, `reserves`, `networth`, `closes`, `rollovers`, `debtPlans`, `categories` e `idempotency`, mais `transaction(work)` e `close()`. Cada agregado tem métodos próprios com semântica de upsert; `transaction` aninhada junta na transação externa.

`StorageStrategy<Config>` é a costura de banco: `name` e `open(config)`. `sqliteStrategy` implementa a porta hoje. Uma estratégia PostgreSQL entra em `src/storage/postgres/` sem tocar no núcleo, porque o domínio só conhece `Storage`.

O driver SQLite também é injetável. `SqliteDriver` expõe `all`, `run`, `exec`, `userVersion`, `setUserVersion`, `transaction` e `close`; `bunSqliteDriver` é o padrão e o único arquivo do pacote que importa `bun:sqlite`.

```ts
const storage = await openSqliteStorage({ file: 'financeiro.sqlite' });
await storage.transaction(async (tx) => {
	await registerTransaction(tx.ledger, clock, ids, entry);
	await tx.settings.save(settings);
});
await storage.close();
```

## Migração

`PRAGMA user_version` guarda a versão aplicada. O passo `0 → 1` cria as tabelas, acrescenta as colunas que faltam num banco antigo e reescreve os dados legados: categoria em português vira slug do catálogo e `prevista|paga` vira `scheduled|paid`. O passo `2` acrescenta `settings.installments`, reescreve `investimento` e `expected` e normaliza a política para `block` quando ausenta ou inválida. O passo `3` acrescenta `categories.label` e `categories.created_at` e semeia as 20 embutidas em `INSERT OR IGNORE`. O passo `4` acrescenta `rollovers.reserve_account_id` e `rollovers.sweeps`; o passo `5` atualiza `funds` com os campos do modelo ampliado; o passo `6` atualiza `debt_plans` com atividade, vencimento informativo e recorrência vinculada. Os nomes de tabela e coluna são os do `financeiro-cli`, então o banco existente abre sem cópia manual.

O cliente soma migrações na mesma escada, acima de `SCHEMA_VERSION` (hoje 9). Versão abaixo falha com `storage_migration_below_sdk`; banco mais novo que o build falha com `storage_schema_newer`. `onBeforeMigrate` recebe o caminho antes de abrir, para o cliente copiar o arquivo.

`readOnly: true` abre o arquivo sem migrar e recusa escrita. Banco atrás do build falha com `storage_schema_older` e `onBeforeMigrate` não roda. Use nos comandos de leitura para não alterar o ledger.

```ts
await openSqliteStorage({
	file,
	onBeforeMigrate: (path) => copyFileSync(path, `${path}.bak`),
	migrations: [
		{ version: 7, statements: ['CREATE TABLE client_prefs (key TEXT PRIMARY KEY, value TEXT NOT NULL)'] }
	]
});
```

## Documento

O formato v24 continua em texto. Aplicativos offline podem gravar o JSON em arquivo ou `localStorage`. `serializeDocument` produz o texto compacto; `readDocument` e `writeDocument` continuam funcionando sobre `DocumentStore`. Fundos guardam conta padrão e atividade opcional; movimentos podem guardar id, nota e lançamento vinculado. Dívidas planejadas incluem atividade e metadados opcionais de vencimento e recorrência.

Com a porta `Storage`, `exportDocument(storage)` monta o documento v24 a partir das tabelas. `importDocument(storage, document)` substitui o conteúdo numa transação. As tabelas guardam o estado atual; o documento é a cópia portátil. Esquema em [docs/document-v24.md](docs/document-v24.md).

## O que o host faz

Implementar `IdGenerator`, `Clock` e um `DocumentStore` quando quiser o arquivo de texto. Passar `today` / `asOf` em toda consulta que depende de "agora". Escolher a estratégia: `openSqliteStorage` ou outra implementação de `Storage`.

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

`DomainError` e `DomainErrorCode`. Códigos atuais: `installment_ids_missing`, `invalid_amount`, `settings_sum_invalid`, `unknown_category`, `invalid_category`, `category_in_use`, `invalid_civil_date`, `recurring_has_payments`.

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

Envelope que carrega sobra ou estouro para o mês seguinte (`none` | `surplus` | `full`). O envelope RFC-009 tem piso `-base` no modo `full`, desconta `sweeps` já varridos, limita a janela a 60 ciclos e devolve avisos `carry_capped`, `carry_floored` e `rollover_window_truncated`; `sweepAmount` segue a regra da issue #43 (excedente sobre o teto base) e `rolloverSweepAmount` varre a sobra positiva inteira.

- `rolloverBalance`, `rolloverEnvelope`, `rolloverWindowStart`, `rolloverSweepAmount`, `sweepAmount`, `orphanRollovers`
- `ROLLOVER_WINDOW_MONTHS` = 60 ciclos

### balance-after

Saldo da conta depois de cada lançamento, na ordem `created_at, id`. Todas as contas entram com o `opening_balance`, inclusive poupança e inativas. `card-expense` devolve `null` e não altera saldo; transferência devolve a origem após o débito e credita o destino para as linhas seguintes. `availableBalanceDelta` mede o delta agregado das contas correntes.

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

Plano de quitação mensal por avalanche ou bola de neve. `monthlySurplus` é o valor acima da soma dos mínimos. `simulatePayoff` devolve ordem, juros, pagamentos mensais, saldo e juros por dívida, baseline de mínimos fixos sem realocação, dívidas não reparáveis e agenda em `schedule`. `PlannedDebt.active` exclui dívidas pausadas; `dueDay` e `recurringId` ficam disponíveis para o cliente.

- `simulatePayoff`

Contas a pagar do mês (recorrência, previsão, fatura, lançamento): `debtUsage`, `projectDebtCost`. Janela do ciclo: `debtsInCycle`, `reserveInCycle`. Rateio da renda: `calculateSplit`, `projectedIncome`, `accumulatedReserve`.

### limit

Limite diário bruto e líquido. Excesso de dívida e de aporte desconta a sobra; o piso é zero.

- `bucket`, `dailyLimit`, `excess`, `netLimit`, `limitWarnings`

### week

Janela da semana (`cycle` ou `mon`) e regra da sobra (`WEEKLY_THRESHOLD` = 7000).

- `weekBounds`, `overtakeRule`

### fund

Provisão para despesa irregular. O saldo e o aporte do mês são derivados dos movimentos.

- `fundAccrual`, `fundSpend`, `fundStatus`, `possibleDuplicate`

### reserve

Custo essencial médio, com o gasto de cada ciclo fechado, e cobertura em meses de reserva.

- `ESSENTIAL_CATEGORIES`, `essentialMonthly`, `coverage`
- `EssentialCycleSpend`

### categories

Catálogo em inglês. Embutidas não saem; personalizada entra com `addCategory`. `Category.label` é opcional e o catálogo embutido não traz rótulo. Nome personalizado é slug `a-z0-9-`, de 2 a 32 caracteres, sem hífen nas pontas. `registerTransaction` e as compras de cartão aceitam um catálogo como último argumento ou campo `catalog`.

- `CATEGORIES`, `listCategories`, `categoriesByFlow`, `isDebt`
- `addCategory`, `renameCategory`, `removeCategory`

### paid-on

Data real do pagamento na ocorrência. `markPaid`, `markScheduled`, `unlinkPayment` e `linkUniquePayments` operam nos mapas `paidOnByMonth` e `paidOnByDay`. Pagamento antigo anterior a esses mapas lê `{}` e não recebe data retroativa.

- `markPaid`, `markScheduled`, `unlinkPayment`, `linkUniquePayments`

### recurring-edit

Reajuste parcial preserva status e pagamentos; aceita nome, valor, categoria, dia, conta, cartão, início, fim e estado ativo. Remoção bloqueia recorrência com pagamento (`recurring_has_payments`) e devolve `{ removed: id }` quando nunca foi paga.

- `editRecurring`, `removeRecurring`

### networth

Fotografia: caixa do razão + ativos manuais + passivo da fatura que vence no mês de `today`.

- `netWorth`, `netWorthChange`

### runway

Menor saldo da projeção, data em dias desde `asOf`, gap até a margem, redução diária e custo fixo diário (`essentialMonthly / 30`). `cashDays` é nulo sem custo fixo. `hasHistory: false` gera `no_history`.

- `runway` (entrada: `projectBalance` + `essentialMonthly` + `safetyMargin` + `asOf`; `hasHistory` opcional)

### close

Fechamento do mês com planejado, realizado, subtotais de caixa e cartão, status por categoria, avisos e itens opcionais. `closedAt` fica no cliente.

- `closeMonth` (`basis`: `cash` | `card` | `all`; `cycle`: `month` | `salary`; `items` opcional)
- `CloseStatus`, `CloseCategoryStatus`, `ClosePlannedSource`, `CloseSubtotal`, `CloseSubtotals`, `CloseTransactionItem`, `CloseCommitmentItem`

### document

Arquivo v27, escada 1–27 e porta de persistência. Esquema em [docs/document-v27.md](docs/document-v27.md).

- `readDocument`, `writeDocument`, `serializeDocument`, `migrateDocument`
- `exportDocument`, `importDocument`
- `emptyDocument`, `validateDocument`, `renderDocumentMarkdown`
- `DOCUMENT_VERSION`, `DOCUMENT_KEYS`, `DOCUMENT_SCHEMA`

O host implementa `DocumentStore` para gravar o texto. `NetWorthAsset` do barrel é o do patrimônio. `CloseWarning` do barrel é o do fechamento (`month_open` ou `open_commitments`). O aviso persistido no documento é `{ code: string }` em `document/schema`.

### storage

Porta agregada e estratégia SQLite.

- `Storage`, `StorageStrategy`, `Collection`, `KeyedCollection`, `SingletonStore`, `ListStore`
- `IdempotencyStore`, `IdempotencyRecord`, `SchemaMigration`
- de `financeiro-sdk/sqlite`: `sqliteStrategy`, `openSqliteStorage`, `openSqliteDatabase`, `createStorage`, `bunSqliteDriver`, `SqliteConfig`, `SqliteDriver`, `SqliteDriverOptions`, `SCHEMA_VERSION`, `StorageError`

## Fora de um id, usados junto

- `validateSettings` — `split.general + debts + reserve` tem que somar 100
- `usageState` / `balanceState` — verde / amarelo / vermelho
