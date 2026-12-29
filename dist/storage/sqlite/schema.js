import { CATEGORIES } from '../../categories/catalog';
/**
 * Versão do esquema do SDK. Sobe só quando a escada muda uma tabela existente
 * ou reescreve dados. Tabela nova em `CREATE TABLE IF NOT EXISTS` também entra
 * numa versão, para o banco antigo saber que precisa da tabela.
 */
export const SCHEMA_VERSION = 9;
/** Falha de armazenamento. Não é erro de domínio: o dado não chegou ao banco. */
export class StorageError extends Error {
    code;
    constructor(code, detail) {
        super(detail === undefined ? code : `${code}: ${detail}`);
        this.name = 'StorageError';
        this.code = code;
    }
}
const TABLES = `
CREATE TABLE IF NOT EXISTS settings (
	id INTEGER PRIMARY KEY CHECK (id = 1),
	currency TEXT NOT NULL,
	general INTEGER NOT NULL,
	debts INTEGER NOT NULL,
	reserve INTEGER NOT NULL,
	safety_margin INTEGER NOT NULL,
	installments TEXT NOT NULL DEFAULT 'block'
);

CREATE TABLE IF NOT EXISTS accounts (
	id TEXT PRIMARY KEY,
	type TEXT NOT NULL,
	name TEXT NOT NULL,
	description TEXT NOT NULL,
	opening_balance INTEGER NOT NULL,
	active INTEGER NOT NULL,
	linked_account_id TEXT,
	category TEXT,
	created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transactions (
	id TEXT PRIMARY KEY,
	date TEXT NOT NULL,
	description TEXT NOT NULL,
	type TEXT NOT NULL,
	amount INTEGER NOT NULL,
	category TEXT NOT NULL,
	account_id TEXT NOT NULL,
	destination_account_id TEXT,
	card_id TEXT,
	invoice_reference TEXT,
	installment_current INTEGER,
	installment_total INTEGER,
	installment_group_id TEXT,
	created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cards (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL,
	credit_limit INTEGER NOT NULL,
	closing_day INTEGER NOT NULL,
	due_day INTEGER NOT NULL,
	color TEXT NOT NULL,
	active INTEGER NOT NULL,
	created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS recurrings (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL,
	category TEXT NOT NULL,
	type TEXT NOT NULL,
	expected_amount INTEGER NOT NULL,
	due_day INTEGER NOT NULL,
	starts_on TEXT NOT NULL,
	ends_on TEXT,
	account_id TEXT NOT NULL,
	card_id TEXT,
	active INTEGER NOT NULL,
	removed_at TEXT,
	status_by_month TEXT NOT NULL,
	payments_by_month TEXT NOT NULL,
	paid_on_by_month TEXT NOT NULL DEFAULT '{}',
	paid_amount_by_month TEXT NOT NULL DEFAULT '{}',
	created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS forecasts (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL,
	amount INTEGER NOT NULL,
	type TEXT NOT NULL,
	frequency TEXT NOT NULL,
	weekdays TEXT,
	ends_on TEXT,
	status_by_day TEXT NOT NULL,
	payments_by_day TEXT NOT NULL,
	paid_on_by_day TEXT NOT NULL DEFAULT '{}',
	paid_amount_by_day TEXT NOT NULL DEFAULT '{}',
	amounts_by_day TEXT NOT NULL,
	excluded_dates TEXT NOT NULL,
	date TEXT NOT NULL,
	category TEXT NOT NULL,
	account_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS category_budgets (
	category TEXT PRIMARY KEY,
	amount INTEGER NOT NULL CHECK (amount >= 0),
	updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS funds (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL,
	category TEXT NOT NULL,
	target INTEGER NOT NULL,
	due TEXT NOT NULL,
	start TEXT NOT NULL,
	account_id TEXT,
	active INTEGER NOT NULL DEFAULT 1,
	created_at TEXT NOT NULL DEFAULT '',
	updated_at TEXT NOT NULL DEFAULT '',
	movements TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reserves (
	position INTEGER PRIMARY KEY,
	target_months INTEGER NOT NULL,
	target_date TEXT,
	monthly_contribution INTEGER NOT NULL DEFAULT 0,
	updated_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS networth_assets (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL,
	kind TEXT NOT NULL,
	value INTEGER NOT NULL,
	active INTEGER NOT NULL,
	acquired_on TEXT,
	note TEXT
);

CREATE TABLE IF NOT EXISTS networth_snapshots (
	month TEXT PRIMARY KEY,
	as_of TEXT NOT NULL,
	ledger_assets INTEGER NOT NULL,
	manual_assets INTEGER NOT NULL,
	card_liabilities INTEGER NOT NULL,
	debt_liabilities INTEGER NOT NULL,
	net INTEGER NOT NULL,
	breakdown TEXT NOT NULL,
	created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS closes (
	month TEXT PRIMARY KEY,
	cycle_start TEXT NOT NULL,
	cycle_end TEXT NOT NULL,
	basis TEXT NOT NULL,
	status TEXT NOT NULL DEFAULT 'closed',
	planned INTEGER NOT NULL,
	actual INTEGER NOT NULL,
	variance INTEGER NOT NULL,
	variance_bps INTEGER,
	categories TEXT NOT NULL,
	subtotals TEXT NOT NULL DEFAULT '{}',
	note TEXT,
	open_commitments INTEGER NOT NULL,
	warnings TEXT NOT NULL,
	closed_at TEXT,
	transactions TEXT,
	commitments TEXT
);

CREATE TABLE IF NOT EXISTS rollovers (
	category TEXT PRIMARY KEY,
	mode TEXT NOT NULL,
	base_ceiling INTEGER NOT NULL,
	cap INTEGER,
	reserve_account_id TEXT,
	start_month TEXT NOT NULL,
	history TEXT NOT NULL,
	sweeps TEXT
);

CREATE TABLE IF NOT EXISTS debt_plans (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL,
	balance INTEGER NOT NULL,
	monthly_rate_bps INTEGER NOT NULL,
	minimum_payment INTEGER NOT NULL,
	active INTEGER NOT NULL DEFAULT 1,
	due_day INTEGER,
	recurring_id TEXT
);

CREATE TABLE IF NOT EXISTS categories (
	value TEXT PRIMARY KEY,
	label TEXT,
	flow TEXT NOT NULL,
	"group" TEXT,
	builtin INTEGER NOT NULL,
	created_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
	key TEXT PRIMARY KEY,
	command TEXT NOT NULL,
	result TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions (date);
CREATE INDEX IF NOT EXISTS idx_transactions_account ON transactions (account_id);
CREATE INDEX IF NOT EXISTS idx_forecasts_date ON forecasts (date);
CREATE INDEX IF NOT EXISTS idx_recurrings_account ON recurrings (account_id);
`;
/** Tabelas do CLI que ganharam coluna depois da criação. */
const ADDED_COLUMNS = [
    { table: 'recurrings', column: 'removed_at', ddl: 'TEXT' },
    { table: 'recurrings', column: 'paid_on_by_month', ddl: "TEXT NOT NULL DEFAULT '{}'" },
    { table: 'recurrings', column: 'paid_amount_by_month', ddl: "TEXT NOT NULL DEFAULT '{}'" },
    { table: 'forecasts', column: 'paid_on_by_day', ddl: "TEXT NOT NULL DEFAULT '{}'" },
    { table: 'forecasts', column: 'paid_amount_by_day', ddl: "TEXT NOT NULL DEFAULT '{}'" },
    { table: 'settings', column: 'installments', ddl: "TEXT NOT NULL DEFAULT 'block'" },
    { table: 'categories', column: 'label', ddl: 'TEXT' },
    { table: 'categories', column: 'flow', ddl: "TEXT NOT NULL DEFAULT '[]'" },
    { table: 'categories', column: 'group', ddl: 'TEXT' },
    { table: 'categories', column: 'builtin', ddl: 'INTEGER NOT NULL DEFAULT 0' },
    { table: 'categories', column: 'created_at', ddl: "TEXT NOT NULL DEFAULT ''" },
    { table: 'rollovers', column: 'reserve_account_id', ddl: 'TEXT' },
    { table: 'rollovers', column: 'sweeps', ddl: 'TEXT' },
    { table: 'funds', column: 'account_id', ddl: 'TEXT' },
    { table: 'funds', column: 'active', ddl: 'INTEGER NOT NULL DEFAULT 1' },
    { table: 'funds', column: 'created_at', ddl: "TEXT NOT NULL DEFAULT ''" },
    { table: 'debt_plans', column: 'active', ddl: 'INTEGER NOT NULL DEFAULT 1' },
    { table: 'debt_plans', column: 'due_day', ddl: 'INTEGER' },
    { table: 'debt_plans', column: 'recurring_id', ddl: 'TEXT' },
    { table: 'reserves', column: 'target_date', ddl: 'TEXT' },
    { table: 'reserves', column: 'monthly_contribution', ddl: 'INTEGER NOT NULL DEFAULT 0' },
    { table: 'reserves', column: 'updated_at', ddl: "TEXT NOT NULL DEFAULT ''" },
    { table: 'funds', column: 'updated_at', ddl: "TEXT NOT NULL DEFAULT ''" },
    { table: 'networth_assets', column: 'acquired_on', ddl: 'TEXT' },
    { table: 'networth_assets', column: 'note', ddl: 'TEXT' },
    { table: 'closes', column: 'status', ddl: "TEXT NOT NULL DEFAULT 'closed'" },
    { table: 'closes', column: 'subtotals', ddl: "TEXT NOT NULL DEFAULT '{}'" },
    { table: 'closes', column: 'note', ddl: 'TEXT' },
    { table: 'closes', column: 'transactions', ddl: 'TEXT' },
    { table: 'closes', column: 'commitments', ddl: 'TEXT' }
];
/**
 * Categorias do formato antigo. Só entram aqui os slugs que mudaram no rename
 * do SDK para inglês; os demais já eram iguais.
 */
const LEGACY_CATEGORIES = {
    salario: 'salary',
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
/** Colunas de categoria espalhadas pelas tabelas de movimento. */
const CATEGORY_COLUMNS = [
    { table: 'transactions', column: 'category' },
    { table: 'recurrings', column: 'category' },
    { table: 'forecasts', column: 'category' },
    { table: 'category_budgets', column: 'category' },
    { table: 'funds', column: 'category' },
    { table: 'rollovers', column: 'category' },
    { table: 'categories', column: 'value' }
];
/**
 * Escada única do SDK e do cliente. `user_version` guarda a última versão
 * aplicada, então a migração do cliente precisa começar acima de
 * `SCHEMA_VERSION`; o SDK só roda os passos próprios que o banco ainda não tem.
 */
function steps(db, clientMigrations) {
    const all = [
        {
            version: 1,
            apply: () => {
                db.exec(TABLES);
                addMissingColumns(db);
                renameLegacyData(db);
            }
        },
        {
            version: 2,
            apply: () => {
                addMissingColumns(db);
                renameLegacyData(db);
                normalizeSettings(db);
            }
        },
        {
            version: 3,
            apply: () => {
                addMissingColumns(db);
                renameLegacyData(db);
                seedBuiltinCategories(db);
            }
        },
        {
            version: 4,
            apply: () => {
                addMissingColumns(db);
                renameLegacyData(db);
            }
        },
        {
            version: 5,
            apply: () => {
                addMissingColumns(db);
            }
        },
        {
            version: 6,
            apply: () => {
                addMissingColumns(db);
                if (tableExists(db, 'debt_plans'))
                    normalizeDebtPlans(db);
            }
        },
        {
            version: 7,
            apply: () => {
                addMissingColumns(db);
                if (tableExists(db, 'reserves')) {
                    db.run("UPDATE reserves SET monthly_contribution = 0 WHERE monthly_contribution IS NULL");
                    db.run("UPDATE reserves SET updated_at = '' WHERE updated_at IS NULL");
                }
            }
        },
        {
            version: 8,
            apply: () => {
                db.exec(`
					CREATE TABLE IF NOT EXISTS networth_snapshots (
						month TEXT PRIMARY KEY,
						as_of TEXT NOT NULL,
						ledger_assets INTEGER NOT NULL,
						manual_assets INTEGER NOT NULL,
						card_liabilities INTEGER NOT NULL,
						debt_liabilities INTEGER NOT NULL,
						net INTEGER NOT NULL,
						breakdown TEXT NOT NULL,
						created_at TEXT NOT NULL
					)
				`);
                addMissingColumns(db);
            }
        },
        {
            version: 9,
            apply: () => {
                addMissingColumns(db);
            }
        }
    ];
    const grouped = new Map();
    for (const migration of clientMigrations) {
        if (migration.version <= SCHEMA_VERSION) {
            throw new StorageError('storage_migration_below_sdk', `migração ${migration.version} precisa ser maior que ${SCHEMA_VERSION}`);
        }
        const statements = grouped.get(migration.version) ?? [];
        statements.push(...migration.statements);
        grouped.set(migration.version, statements);
    }
    for (const [version, statements] of grouped) {
        all.push({
            version,
            apply: () => {
                for (const statement of statements)
                    db.exec(statement);
            }
        });
    }
    return all.sort((left, right) => left.version - right.version);
}
/**
 * Cria o que falta e sobe o banco até a última versão conhecida. Um arquivo
 * vazio e um banco do CLI chegam os dois ao topo; o que distingue é o estado
 * das tabelas, conferido a cada passo.
 */
export function migrateSchema(db, clientMigrations = []) {
    const ladder = steps(db, clientMigrations);
    const top = ladder.at(-1)?.version ?? 0;
    const current = db.userVersion();
    if (current > top) {
        throw new StorageError('storage_schema_newer', `banco na versão ${current}, este build conhece ${top}`);
    }
    if (current === top)
        return;
    db.transaction(() => {
        for (const step of ladder) {
            if (step.version <= current)
                continue;
            step.apply();
            db.setUserVersion(step.version);
        }
    });
}
/**
 * Confere a versão sem escrever no arquivo. É a checagem da abertura somente
 * leitura: banco atrás do build falha com `storage_schema_older` em vez de
 * migrar; banco à frente falha com `storage_schema_newer`.
 */
export function assertSchemaCurrent(db, clientMigrations = []) {
    const ladder = steps(db, clientMigrations);
    const top = ladder.at(-1)?.version ?? 0;
    const current = db.userVersion();
    if (current > top) {
        throw new StorageError('storage_schema_newer', `banco na versão ${current}, este build conhece ${top}`);
    }
    if (current < top) {
        throw new StorageError('storage_schema_older', `banco na versão ${current}, este build conhece ${top}; abra em modo de escrita para migrar`);
    }
}
function addMissingColumns(db) {
    for (const { table, column, ddl } of ADDED_COLUMNS) {
        if (!tableExists(db, table))
            continue;
        const columns = db.all(`PRAGMA table_info(${table})`);
        if (columns.some((row) => row.name === column))
            continue;
        db.exec(`ALTER TABLE ${table} ADD COLUMN "${column}" ${ddl}`);
    }
}
/**
 * Reescreve os valores em português deixados pelas versões anteriores: as
 * categorias dos movimentos e o status de recorrência e previsão.
 */
function renameLegacyData(db) {
    for (const [legacy, current] of Object.entries(LEGACY_CATEGORIES)) {
        for (const { table, column } of CATEGORY_COLUMNS) {
            db.run(`UPDATE ${table} SET ${column} = ? WHERE ${column} = ?`, [current, legacy]);
        }
    }
    db.exec(`UPDATE recurrings SET status_by_month = replace(replace(replace(replace(replace(status_by_month, '"paga"', '"paid"'), '"prevista"', '"scheduled"'), '"esperada"', '"scheduled"'), '"pendente"', '"scheduled"'), '"expected"', '"scheduled"') WHERE status_by_month LIKE '%"paga"%' OR status_by_month LIKE '%"prevista"%' OR status_by_month LIKE '%"esperada"%' OR status_by_month LIKE '%"pendente"%' OR status_by_month LIKE '%"expected"%'`);
    db.exec(`UPDATE forecasts SET status_by_day = replace(status_by_day, '"paga"', '"paid"') WHERE status_by_day LIKE '%"paga"%'`);
}
function tableExists(db, table) {
    return db.all("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?", [table]).length > 0;
}
function normalizeDebtPlans(db) {
    db.run('UPDATE debt_plans SET active = 1 WHERE active IS NULL');
}
function normalizeSettings(db) {
    db.run(`UPDATE settings SET installments = 'block' WHERE installments IS NULL OR installments NOT IN ('warn', 'block')`);
}
/** As 20 embutidas entram em ordem fixa; o que já existe não é tocado. */
function seedBuiltinCategories(db) {
    for (const category of CATEGORIES) {
        db.run(`INSERT OR IGNORE INTO categories (value, label, flow, "group", builtin) VALUES (?, ?, ?, ?, ?)`, [
            category.value,
            category.label ?? null,
            JSON.stringify(category.flow),
            category.group ?? null,
            category.builtin ? 1 : 0
        ]);
    }
}
//# sourceMappingURL=schema.js.map