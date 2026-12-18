import { bit, nullable, readBoolean, readNumber, readOptionalText, readText } from './rows';
export function sqliteSettings(db) {
    return {
        read: async () => readSettings(db),
        save: async (settings) => {
            db.run(`INSERT INTO settings (id, currency, general, debts, reserve, safety_margin, installments)
				 VALUES (1, ?, ?, ?, ?, ?, ?)
				 ON CONFLICT(id) DO UPDATE SET
					currency = excluded.currency,
					general = excluded.general,
					debts = excluded.debts,
					reserve = excluded.reserve,
					safety_margin = excluded.safety_margin,
					installments = excluded.installments`, [
                settings.currency,
                settings.split.general,
                settings.split.debts,
                settings.split.reserve,
                settings.safetyMargin,
                settings.installments
            ]);
        }
    };
}
function readSettings(db) {
    const row = db.all('SELECT currency, general, debts, reserve, safety_margin, installments FROM settings WHERE id = 1')[0];
    if (row === undefined)
        return null;
    return {
        currency: readText(row.currency, 'BRL'),
        split: {
            general: readNumber(row.general, 70),
            debts: readNumber(row.debts, 20),
            reserve: readNumber(row.reserve, 10)
        },
        safetyMargin: readNumber(row.safety_margin),
        installments: row.installments === 'warn' ? 'warn' : 'block'
    };
}
/**
 * Contas e lançamentos. A ordem é `created_at, id` nas duas listas, a mesma
 * que os serviços do ledger esperam ao recompor saldo.
 */
export function sqliteLedger(db) {
    return {
        listAccounts: async () => db
            .all('SELECT * FROM accounts ORDER BY created_at, id')
            .map(accountFromRow),
        saveAccount: async (account) => {
            db.run(`INSERT INTO accounts (
					id, type, name, description, opening_balance, active,
					linked_account_id, category, created_at
				 ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
				 ON CONFLICT(id) DO UPDATE SET
					type = excluded.type,
					name = excluded.name,
					description = excluded.description,
					opening_balance = excluded.opening_balance,
					active = excluded.active,
					linked_account_id = excluded.linked_account_id,
					category = excluded.category,
					created_at = excluded.created_at`, [
                account.id,
                account.type,
                account.name,
                account.description,
                account.openingBalance,
                bit(account.active),
                nullable(account.linkedAccountId),
                nullable(account.category),
                account.createdAt
            ]);
        },
        deleteAccount: async (id) => {
            db.run('DELETE FROM accounts WHERE id = ?', [id]);
        },
        listTransactions: async () => db
            .all('SELECT * FROM transactions ORDER BY created_at, id')
            .map(transactionFromRow),
        insertTransaction: async (transaction) => {
            db.run(`INSERT INTO transactions (
					id, date, description, type, amount, category, account_id,
					destination_account_id, card_id, invoice_reference,
					installment_current, installment_total, installment_group_id, created_at
				 ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
                transaction.id,
                transaction.date,
                transaction.description,
                transaction.type,
                transaction.amount,
                transaction.category,
                transaction.accountId,
                nullable(transaction.destinationAccountId),
                nullable(transaction.cardId),
                nullable(transaction.invoiceReference),
                nullable(transaction.installment?.current),
                nullable(transaction.installment?.total),
                nullable(transaction.installmentGroupId),
                transaction.createdAt
            ]);
        },
        deleteTransaction: async (id) => {
            db.run('DELETE FROM transactions WHERE id = ?', [id]);
        }
    };
}
export function sqliteIdempotency(db) {
    return {
        find: async (key) => {
            const row = db.all('SELECT command, result FROM idempotency_keys WHERE key = ?', [key])[0];
            if (row === undefined)
                return null;
            const record = {
                command: readText(row.command),
                result: readText(row.result)
            };
            return record;
        },
        save: async (key, record) => {
            db.run(`INSERT INTO idempotency_keys (key, command, result) VALUES (?, ?, ?)
				 ON CONFLICT(key) DO UPDATE SET
					command = excluded.command,
					result = excluded.result`, [key, record.command, record.result]);
        }
    };
}
function accountFromRow(row) {
    const account = {
        id: readText(row.id),
        type: row.type === 'savings' ? 'savings' : 'checking',
        name: readText(row.name),
        description: readText(row.description),
        openingBalance: readNumber(row.opening_balance),
        active: readBoolean(row.active, true),
        createdAt: readText(row.created_at)
    };
    const linked = readOptionalText(row.linked_account_id);
    if (linked !== undefined)
        account.linkedAccountId = linked;
    if (row.category === 'reserve' || row.category === 'goal')
        account.category = row.category;
    return account;
}
function transactionFromRow(row) {
    const transaction = {
        id: readText(row.id),
        date: readText(row.date),
        description: readText(row.description),
        type: transactionType(row.type),
        amount: readNumber(row.amount),
        category: readText(row.category),
        accountId: readText(row.account_id),
        createdAt: readText(row.created_at)
    };
    const destination = readOptionalText(row.destination_account_id);
    if (destination !== undefined)
        transaction.destinationAccountId = destination;
    const cardId = readOptionalText(row.card_id);
    if (cardId !== undefined)
        transaction.cardId = cardId;
    const invoice = readOptionalText(row.invoice_reference);
    if (invoice !== undefined)
        transaction.invoiceReference = invoice;
    if (typeof row.installment_current === 'number' && typeof row.installment_total === 'number') {
        transaction.installment = {
            current: row.installment_current,
            total: row.installment_total
        };
    }
    const group = readOptionalText(row.installment_group_id);
    if (group !== undefined)
        transaction.installmentGroupId = group;
    return transaction;
}
function transactionType(value) {
    if (value === 'income' || value === 'expense' || value === 'transfer')
        return value;
    if (value === 'card-expense')
        return 'card-expense';
    return 'invoice-payment';
}
//# sourceMappingURL=core.js.map