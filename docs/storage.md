# Persistência

O SDK entrega objetos e recebe objetos. A persistência é opcional e mora atrás de uma porta, para a mesma regra rodar em SQLite, PostgreSQL ou no navegador sem mudar o domínio.

## Porta

`src/storage/ports.ts` declara `Storage`. Cada propriedade é um agregado:

| Propriedade | Forma | Chave |
| --- | --- | --- |
| `ledger` | `LedgerRepository` | `id` |
| `settings` | `SingletonStore` | linha `id = 1` |
| `cards`, `recurrings`, `forecasts`, `funds`, `networth`, `debtPlans` | `Collection` | `id` |
| `budgets` | `KeyedCollection` | `category` |
| `closes` | `KeyedCollection` | `month` |
| `rollovers` | `KeyedCollection` | `category` |
| `reserves`, `categories` | `ListStore` | lista inteira |
| `idempotency` | `IdempotencyStore` | chave da requisição |

`save` insere ou substitui, então o cliente chama sem consultar antes. `list` sai na ordem dos dados: `createdAt` crescente e, no empate, `id` crescente; nas coleções com chave própria, a ordem é a da chave.

`transaction(work)` roda `work` numa transação e devolve o resultado. Chamada aninhada junta na transação externa. Falha em `work` desfaz o que a transação escreveu.

## Estratégia

`StorageStrategy<Config>` tem `name` e `open(config)`. `sqliteStrategy` é a implementação de hoje. Para uma estratégia nova, crie `src/storage/<nome>/` com `open` devolvendo `Storage`; o núcleo não muda, porque nenhum serviço de aplicação importa `src/storage/sqlite/`.

## SQLite

`src/storage/sqlite/` tem quatro peças:

- `driver.ts` — a porta `SqliteDriver`.
- `bun-driver.ts` — o driver padrão sobre `bun:sqlite`.
- `schema.ts` — tabelas, índices e a escada de migração.
- `storage.ts` — a porta `Storage` montada sobre o driver.

O driver alternativo entra por `SqliteConfig.driver`, então um processo em Node injeta o seu e o resto do pacote continua igual.

## Migração

`PRAGMA user_version` guarda a versão. O SDK conhece `SCHEMA_VERSION`; o cliente declara suas migrações acima dela. A versão atual do SDK é 9.

- Banco vazio: cria as tabelas e grava a versão.
- Banco do `financeiro-cli`: acrescenta as colunas que faltam, reescreve categoria em português para o slug do catálogo e `prevista|paga|expected` para `scheduled|paid`; o passo 2 acrescenta `settings.installments`, reescreve `investimento` e normaliza a política para `block`; o passo 3 acrescenta `categories.label` e `categories.created_at` e semeia as 20 categorias embutidas sem tocar nas que já existem; o passo 4 acrescenta `rollovers.reserve_account_id` e `rollovers.sweeps`; o passo 5 acrescenta conta padrão, estado e carimbos aos fundos; o passo 6 acrescenta atividade, vencimento informativo e recorrência vinculada a `debt_plans`, mantendo registros antigos ativos; o passo 7 acrescenta prazo, aporte mensal e carimbo às metas de `reserves`. O banco vazio e o banco do CLI v0.4.3 passam pela escada sem perder linhas.
- Banco mais novo que o build: falha com `storage_schema_newer`.
- Migração do cliente abaixo do SDK: falha com `storage_migration_below_sdk`.

`onBeforeMigrate` recebe o caminho antes da abertura para o cliente copiar o arquivo.

`readOnly: true` abre sem migrar e em modo somente leitura. `onBeforeMigrate` não roda, banco atrás do build falha com `storage_schema_older` e o arquivo fica intacto; banco à frente falha com `storage_schema_newer`. Escrita pelo driver somente leitura falha no SQLite.

## Documento

O documento v25 guarda `active`, `dueDay` e `recurringId` nas dívidas planejadas, além de `targetDate`, `monthlyContribution` e `updatedAt` nas metas de reserva. `exportDocument(storage)` monta o documento a partir das tabelas e `importDocument(storage, document)` substitui o conteúdo numa transação. O import substitui todo o estado: o que não vier no documento sai do banco.

`DocumentStore`, `readDocument`, `writeDocument` e `serializeDocument` seguem iguais, para um modo offline gravar o JSON em arquivo ou `localStorage`.
