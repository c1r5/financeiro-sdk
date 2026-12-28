import { bit, readBoolean, readJson, readNumber, readOptionalNumber, readOptionalText, readText, writeJson } from './rows';
/** Agregados com `id` próprio, na ordem `created_at, id`. */
export function sqliteCards(db) {
    return {
        list: async () => db.all('SELECT * FROM cards ORDER BY created_at, id').map(cardFromRow),
        find: async (id) => first(db.all('SELECT * FROM cards WHERE id = ?', [id]), cardFromRow),
        save: async (card) => {
            db.run(`INSERT INTO cards (id, name, credit_limit, closing_day, due_day, color, active, created_at)
				 VALUES (?, ?, ?, ?, ?, ?, ?, ?)
				 ON CONFLICT(id) DO UPDATE SET
					name = excluded.name,
					credit_limit = excluded.credit_limit,
					closing_day = excluded.closing_day,
					due_day = excluded.due_day,
					color = excluded.color,
					active = excluded.active,
					created_at = excluded.created_at`, [
                card.id,
                card.name,
                card.limit,
                card.closingDay,
                card.dueDay,
                card.color,
                bit(card.active),
                card.createdAt
            ]);
        },
        remove: async (id) => {
            db.run('DELETE FROM cards WHERE id = ?', [id]);
        }
    };
}
export function sqliteRecurrings(db) {
    return {
        list: async () => db
            .all('SELECT * FROM recurrings ORDER BY created_at, id')
            .map(recurringFromRow),
        find: async (id) => first(db.all('SELECT * FROM recurrings WHERE id = ?', [id]), recurringFromRow),
        save: async (recurring) => {
            db.run(`INSERT INTO recurrings (
					id, name, category, type, expected_amount, due_day, starts_on, ends_on,
					account_id, card_id, active, removed_at, status_by_month, payments_by_month,
					paid_on_by_month, paid_amount_by_month, created_at
				 ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
				 ON CONFLICT(id) DO UPDATE SET
					name = excluded.name,
					category = excluded.category,
					type = excluded.type,
					expected_amount = excluded.expected_amount,
					due_day = excluded.due_day,
					starts_on = excluded.starts_on,
					ends_on = excluded.ends_on,
					account_id = excluded.account_id,
					card_id = excluded.card_id,
					active = excluded.active,
					removed_at = excluded.removed_at,
					status_by_month = excluded.status_by_month,
					payments_by_month = excluded.payments_by_month,
					paid_on_by_month = excluded.paid_on_by_month,
					paid_amount_by_month = excluded.paid_amount_by_month,
					created_at = excluded.created_at`, [
                recurring.id,
                recurring.name,
                recurring.category,
                recurring.type,
                recurring.expectedAmount,
                recurring.dueDay,
                recurring.startsOn,
                recurring.endsOn ?? null,
                recurring.accountId,
                recurring.cardId ?? null,
                bit(recurring.active),
                recurring.removedAt ?? null,
                JSON.stringify(recurring.statusByMonth),
                JSON.stringify(recurring.paymentsByMonth ?? {}),
                JSON.stringify(recurring.paidOnByMonth ?? {}),
                JSON.stringify(recurring.paidAmountByMonth ?? {}),
                recurring.createdAt
            ]);
        },
        remove: async (id) => {
            db.run('DELETE FROM recurrings WHERE id = ?', [id]);
        }
    };
}
export function sqliteForecasts(db) {
    return {
        list: async () => db.all('SELECT * FROM forecasts ORDER BY date, id').map(forecastFromRow),
        find: async (id) => first(db.all('SELECT * FROM forecasts WHERE id = ?', [id]), forecastFromRow),
        save: async (forecast) => {
            db.run(`INSERT INTO forecasts (
					id, name, amount, type, frequency, weekdays, ends_on, status_by_day,
					payments_by_day, paid_on_by_day, paid_amount_by_day, amounts_by_day,
					excluded_dates, date, category, account_id
				 ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
				 ON CONFLICT(id) DO UPDATE SET
					name = excluded.name,
					amount = excluded.amount,
					type = excluded.type,
					frequency = excluded.frequency,
					weekdays = excluded.weekdays,
					ends_on = excluded.ends_on,
					status_by_day = excluded.status_by_day,
					payments_by_day = excluded.payments_by_day,
					paid_on_by_day = excluded.paid_on_by_day,
					paid_amount_by_day = excluded.paid_amount_by_day,
					amounts_by_day = excluded.amounts_by_day,
					excluded_dates = excluded.excluded_dates,
					date = excluded.date,
					category = excluded.category,
					account_id = excluded.account_id`, [
                forecast.id,
                forecast.name,
                forecast.amount,
                forecast.type,
                forecast.frequency,
                forecast.weekdays ? JSON.stringify(forecast.weekdays) : null,
                forecast.endsOn ?? null,
                JSON.stringify(forecast.statusByDay ?? {}),
                JSON.stringify(forecast.paymentsByDay ?? {}),
                JSON.stringify(forecast.paidOnByDay ?? {}),
                JSON.stringify(forecast.paidAmountByDay ?? {}),
                JSON.stringify(forecast.amountsByDay ?? {}),
                JSON.stringify(forecast.excludedDates ?? []),
                forecast.date,
                forecast.category ?? 'other',
                forecast.accountId ?? ''
            ]);
        },
        remove: async (id) => {
            db.run('DELETE FROM forecasts WHERE id = ?', [id]);
        }
    };
}
export function sqliteBudgets(db) {
    return {
        list: async () => db.all('SELECT * FROM category_budgets ORDER BY category').map(budgetFromRow),
        find: async (category) => {
            const row = db.all('SELECT * FROM category_budgets WHERE category = ?', [category])[0];
            return row === undefined ? null : budgetFromRow(row);
        },
        save: async (budget) => {
            // Sem carimbo do cliente, o banco preenche a hora.
            db.run(`INSERT INTO category_budgets (category, amount, updated_at)
				 VALUES (?, ?, COALESCE(?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')))
				 ON CONFLICT(category) DO UPDATE SET
					amount = excluded.amount,
					updated_at = excluded.updated_at`, [budget.category, budget.ceiling, budget.updatedAt ?? null]);
        },
        remove: async (category) => {
            db.run('DELETE FROM category_budgets WHERE category = ?', [category]);
        }
    };
}
export function sqliteFunds(db) {
    return {
        list: async () => db.all('SELECT * FROM funds ORDER BY name, id').map(fundFromRow),
        find: async (id) => first(db.all('SELECT * FROM funds WHERE id = ?', [id]), fundFromRow),
        save: async (fund) => {
            db.run(`INSERT INTO funds (id, name, category, target, due, start, account_id, active, created_at, updated_at, movements)
				 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
				 ON CONFLICT(id) DO UPDATE SET
					name = excluded.name,
					category = excluded.category,
					target = excluded.target,
					due = excluded.due,
					start = excluded.start,
					account_id = excluded.account_id,
					active = excluded.active,
					created_at = excluded.created_at,
					updated_at = excluded.updated_at,
					movements = excluded.movements`, [
                fund.id,
                fund.name,
                fund.category,
                fund.target,
                fund.due,
                fund.start,
                fund.accountId ?? null,
                bit(fund.active),
                fund.createdAt ?? '',
                fund.updatedAt ?? '',
                JSON.stringify(fund.movements)
            ]);
        },
        remove: async (id) => {
            db.run('DELETE FROM funds WHERE id = ?', [id]);
        }
    };
}
export function sqliteReserves(db) {
    return {
        read: async () => db.all('SELECT target_months, target_date, monthly_contribution, updated_at FROM reserves ORDER BY position').map((row) => ({
            targetMonths: readNumber(row.target_months),
            ...(typeof row.target_date === 'string' ? { targetDate: row.target_date } : {}),
            monthlyContribution: readNumber(row.monthly_contribution),
            updatedAt: readText(row.updated_at)
        })),
        save: async (targets) => {
            db.run('DELETE FROM reserves');
            targets.forEach((target, index) => {
                db.run('INSERT INTO reserves (position, target_months, target_date, monthly_contribution, updated_at) VALUES (?, ?, ?, ?, ?)', [
                    index,
                    target.targetMonths,
                    target.targetDate ?? null,
                    target.monthlyContribution ?? 0,
                    target.updatedAt ?? ''
                ]);
            });
        }
    };
}
export function sqliteNetWorth(db) {
    return {
        list: async () => db.all('SELECT * FROM networth_assets ORDER BY name, id').map(networthFromRow),
        find: async (id) => first(db.all('SELECT * FROM networth_assets WHERE id = ?', [id]), networthFromRow),
        save: async (asset) => {
            db.run(`INSERT INTO networth_assets (id, name, kind, value, active, acquired_on, note)
				 VALUES (?, ?, ?, ?, ?, ?, ?)
				 ON CONFLICT(id) DO UPDATE SET
					name = excluded.name,
					kind = excluded.kind,
					value = excluded.value,
					active = excluded.active,
					acquired_on = excluded.acquired_on,
					note = excluded.note`, [asset.id, asset.name, asset.kind, asset.value, bit(asset.active), asset.acquiredOn ?? null, asset.note ?? null]);
        },
        remove: async (id) => {
            db.run('DELETE FROM networth_assets WHERE id = ?', [id]);
        }
    };
}
export function sqliteNetWorthSnapshots(db) {
    return {
        list: async () => db.all('SELECT * FROM networth_snapshots ORDER BY month').map(networthSnapshotFromRow),
        find: async (month) => {
            const row = db.all('SELECT * FROM networth_snapshots WHERE month = ?', [month])[0];
            return row === undefined ? null : networthSnapshotFromRow(row);
        },
        save: async (snapshot) => {
            db.run(`INSERT INTO networth_snapshots (month, as_of, ledger_assets, manual_assets, card_liabilities, debt_liabilities, net, breakdown, created_at)
				 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
				 ON CONFLICT(month) DO UPDATE SET
					as_of = excluded.as_of,
					ledger_assets = excluded.ledger_assets,
					manual_assets = excluded.manual_assets,
					card_liabilities = excluded.card_liabilities,
					debt_liabilities = excluded.debt_liabilities,
					net = excluded.net,
					breakdown = excluded.breakdown,
					created_at = excluded.created_at`, [
                snapshot.month,
                snapshot.asOf,
                snapshot.assets.ledger,
                snapshot.assets.manual,
                snapshot.liabilities.cards,
                snapshot.liabilities.debts,
                snapshot.net,
                JSON.stringify(snapshot.breakdown),
                snapshot.createdAt
            ]);
        },
        remove: async (month) => {
            db.run('DELETE FROM networth_snapshots WHERE month = ?', [month]);
        }
    };
}
export function sqliteCloses(db) {
    return {
        list: async () => db.all('SELECT * FROM closes ORDER BY month').map(closeFromRow),
        find: async (month) => {
            const row = db.all('SELECT * FROM closes WHERE month = ?', [month])[0];
            return row === undefined ? null : closeFromRow(row);
        },
        save: async (record) => {
            db.run(`INSERT INTO closes (
					month, cycle_start, cycle_end, basis, status, planned, actual, variance,
					variance_bps, categories, subtotals, note, open_commitments, warnings,
					closed_at, transactions, commitments
				 ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
				 ON CONFLICT(month) DO UPDATE SET
					cycle_start = excluded.cycle_start,
					cycle_end = excluded.cycle_end,
					basis = excluded.basis,
					status = excluded.status,
					planned = excluded.planned,
					actual = excluded.actual,
					variance = excluded.variance,
					variance_bps = excluded.variance_bps,
					categories = excluded.categories,
					subtotals = excluded.subtotals,
					note = excluded.note,
					open_commitments = excluded.open_commitments,
					warnings = excluded.warnings,
					closed_at = excluded.closed_at,
					transactions = excluded.transactions,
					commitments = excluded.commitments`, [
                record.month,
                record.cycle.start,
                record.cycle.end,
                record.basis,
                record.status,
                record.planned,
                record.actual,
                record.variance,
                record.varianceBps,
                JSON.stringify(record.categories),
                JSON.stringify(record.subtotals),
                record.note,
                record.openCommitments,
                JSON.stringify(record.warnings),
                record.closedAt ?? null,
                record.transactions === undefined ? null : JSON.stringify(record.transactions),
                record.commitments === undefined ? null : JSON.stringify(record.commitments)
            ]);
        },
        remove: async (month) => {
            db.run('DELETE FROM closes WHERE month = ?', [month]);
        }
    };
}
export function sqliteRollovers(db) {
    return {
        list: async () => db.all('SELECT * FROM rollovers ORDER BY category').map(rolloverFromRow),
        find: async (category) => {
            const row = db.all('SELECT * FROM rollovers WHERE category = ?', [category])[0];
            return row === undefined ? null : rolloverFromRow(row);
        },
        save: async (envelope) => {
            db.run(`INSERT INTO rollovers (category, mode, base_ceiling, cap, reserve_account_id, start_month, history, sweeps)
				 VALUES (?, ?, ?, ?, ?, ?, ?, ?)
				 ON CONFLICT(category) DO UPDATE SET
					mode = excluded.mode,
					base_ceiling = excluded.base_ceiling,
					cap = excluded.cap,
					reserve_account_id = excluded.reserve_account_id,
					start_month = excluded.start_month,
					history = excluded.history,
					sweeps = excluded.sweeps`, [
                envelope.category,
                envelope.mode,
                envelope.baseCeiling,
                envelope.cap ?? null,
                envelope.reserveAccountId ?? null,
                envelope.startMonth,
                JSON.stringify(envelope.history),
                envelope.sweeps === undefined ? null : JSON.stringify(envelope.sweeps)
            ]);
        },
        remove: async (category) => {
            db.run('DELETE FROM rollovers WHERE category = ?', [category]);
        }
    };
}
function networthSnapshotFromRow(row) {
    return {
        month: readText(row.month),
        asOf: readText(row.as_of),
        assets: {
            ledger: readNumber(row.ledger_assets),
            manual: readNumber(row.manual_assets),
            total: readNumber(row.ledger_assets) + readNumber(row.manual_assets)
        },
        liabilities: {
            cards: readNumber(row.card_liabilities),
            debts: readNumber(row.debt_liabilities),
            total: readNumber(row.card_liabilities) + readNumber(row.debt_liabilities)
        },
        net: readNumber(row.net),
        breakdown: readJson(row.breakdown, []),
        createdAt: readText(row.created_at)
    };
}
export function sqliteDebtPlans(db) {
    return {
        list: async () => db.all('SELECT * FROM debt_plans ORDER BY name, id').map(debtFromRow),
        find: async (id) => first(db.all('SELECT * FROM debt_plans WHERE id = ?', [id]), debtFromRow),
        save: async (debt) => {
            db.run(`INSERT INTO debt_plans (id, name, balance, monthly_rate_bps, minimum_payment, active, due_day, recurring_id)
				 VALUES (?, ?, ?, ?, ?, ?, ?, ?)
				 ON CONFLICT(id) DO UPDATE SET
					name = excluded.name,
					balance = excluded.balance,
					monthly_rate_bps = excluded.monthly_rate_bps,
					minimum_payment = excluded.minimum_payment,
					active = excluded.active,
					due_day = excluded.due_day,
					recurring_id = excluded.recurring_id`, [debt.id, debt.name, debt.balance, debt.monthlyRateBps, debt.minimumPayment, bit(debt.active !== false), debt.dueDay ?? null, debt.recurringId ?? null]);
        },
        remove: async (id) => {
            db.run('DELETE FROM debt_plans WHERE id = ?', [id]);
        }
    };
}
export function sqliteCategories(db) {
    return {
        read: async () => db.all('SELECT * FROM categories ORDER BY rowid').map(categoryFromRow),
        save: async (catalog) => {
            db.run('DELETE FROM categories');
            for (const category of catalog) {
                db.run('INSERT INTO categories (value, label, flow, "group", builtin) VALUES (?, ?, ?, ?, ?)', [
                    category.value,
                    category.label ?? null,
                    JSON.stringify(category.flow),
                    category.group ?? null,
                    bit(category.builtin)
                ]);
            }
        }
    };
}
function first(rows, fromRow) {
    const row = rows[0];
    return row === undefined ? null : fromRow(row);
}
function cardFromRow(row) {
    return {
        id: readText(row.id),
        name: readText(row.name),
        limit: readNumber(row.credit_limit),
        closingDay: readNumber(row.closing_day),
        dueDay: readNumber(row.due_day),
        color: readText(row.color),
        active: readBoolean(row.active, true),
        createdAt: readText(row.created_at)
    };
}
function recurringFromRow(row) {
    const status = readJson(row.status_by_month, {});
    const statusByMonth = {};
    for (const [month, value] of Object.entries(status)) {
        statusByMonth[month] = value === 'paid' || value === 'paga' ? 'paid' : 'scheduled';
    }
    const recurring = {
        id: readText(row.id),
        name: readText(row.name),
        category: readText(row.category),
        type: row.type === 'income' ? 'income' : 'expense',
        expectedAmount: readNumber(row.expected_amount),
        dueDay: readNumber(row.due_day),
        startsOn: readText(row.starts_on),
        accountId: readText(row.account_id),
        active: readBoolean(row.active, true),
        statusByMonth,
        createdAt: readText(row.created_at)
    };
    const endsOn = readOptionalText(row.ends_on);
    if (endsOn !== undefined)
        recurring.endsOn = endsOn;
    const cardId = readOptionalText(row.card_id);
    if (cardId !== undefined)
        recurring.cardId = cardId;
    const removedAt = readOptionalText(row.removed_at);
    if (removedAt !== undefined)
        recurring.removedAt = removedAt;
    recurring.paymentsByMonth = readJson(row.payments_by_month, {});
    recurring.paidOnByMonth = readJson(row.paid_on_by_month, {});
    recurring.paidAmountByMonth = readJson(row.paid_amount_by_month, {});
    return recurring;
}
function forecastFromRow(row) {
    const forecast = {
        id: readText(row.id),
        name: readText(row.name),
        amount: readNumber(row.amount),
        type: row.type === 'income' ? 'income' : 'expense',
        frequency: frequency(row.frequency),
        date: readText(row.date)
    };
    const weekdays = readJson(row.weekdays, null);
    if (weekdays !== null)
        forecast.weekdays = weekdays;
    const endsOn = readOptionalText(row.ends_on);
    if (endsOn !== undefined)
        forecast.endsOn = endsOn;
    const status = readJson(row.status_by_day, {});
    const statusByDay = {};
    for (const day of Object.keys(status))
        statusByDay[day] = 'paid';
    forecast.statusByDay = statusByDay;
    forecast.paymentsByDay = readJson(row.payments_by_day, {});
    forecast.paidOnByDay = readJson(row.paid_on_by_day, {});
    forecast.paidAmountByDay = readJson(row.paid_amount_by_day, {});
    forecast.amountsByDay = readJson(row.amounts_by_day, {});
    forecast.excludedDates = readJson(row.excluded_dates, []);
    const category = readOptionalText(row.category);
    if (category !== undefined)
        forecast.category = category;
    const accountId = readOptionalText(row.account_id);
    if (accountId !== undefined)
        forecast.accountId = accountId;
    return forecast;
}
function budgetFromRow(row) {
    const budget = {
        category: readText(row.category),
        ceiling: readNumber(row.amount)
    };
    const updatedAt = readOptionalText(row.updated_at);
    if (updatedAt !== undefined)
        budget.updatedAt = updatedAt;
    return budget;
}
function frequency(value) {
    if (value === 'daily')
        return 'daily';
    if (value === 'once')
        return 'once';
    return 'monthly';
}
function fundFromRow(row) {
    return {
        id: readText(row.id),
        name: readText(row.name),
        category: readText(row.category),
        target: readNumber(row.target),
        due: readText(row.due),
        start: readText(row.start),
        accountId: readOptionalText(row.account_id),
        active: readBoolean(row.active, true),
        createdAt: readText(row.created_at),
        updatedAt: readText(row.updated_at),
        movements: readJson(row.movements, [])
    };
}
function networthFromRow(row) {
    const asset = {
        id: readText(row.id),
        name: readText(row.name),
        kind: networthKind(row.kind),
        value: readNumber(row.value),
        active: readBoolean(row.active, true)
    };
    const acquiredOn = readOptionalText(row.acquired_on);
    const note = readOptionalText(row.note);
    if (acquiredOn !== undefined)
        asset.acquiredOn = acquiredOn;
    if (note !== undefined)
        asset.note = note;
    return asset;
}
function networthKind(value) {
    if (value === 'cash' || value === 'investment' || value === 'property' || value === 'vehicle') {
        return value;
    }
    return 'other';
}
function closeFromRow(row) {
    const basis = readText(row.basis, 'cash');
    const planned = readNumber(row.planned);
    const actual = readNumber(row.actual);
    const rawCategories = readJson(row.categories, []);
    const categories = rawCategories.map((entry) => {
        const categoryPlanned = readNumber(entry.planned);
        const categoryActual = readNumber(entry.actual);
        const variance = readNumber(entry.variance, categoryPlanned - categoryActual);
        const status = entry.status === 'on' || entry.status === 'under' || entry.status === 'over'
            ? entry.status
            : legacyCategoryStatus(categoryPlanned, categoryActual, variance);
        const varianceBps = entry.varianceBps === null
            ? null
            : readOptionalNumber(entry.varianceBps) ??
                (categoryPlanned !== 0 ? Math.round((variance * 10000) / categoryPlanned) : null);
        const source = entry.plannedSource === 'budget' ||
            entry.plannedSource === 'recurring' ||
            entry.plannedSource === 'forecast' ||
            entry.plannedSource === 'mixed' ||
            entry.plannedSource === 'none'
            ? entry.plannedSource
            : categoryPlanned > 0
                ? 'budget'
                : 'none';
        return {
            category: readText(entry.category),
            planned: categoryPlanned,
            actual: categoryActual,
            variance,
            varianceBps,
            status,
            plannedSource: source
        };
    });
    const rawSubtotals = readJson(row.subtotals, null);
    const subtotal = (value) => {
        const entry = typeof value === 'object' && value !== null ? value : {};
        return { planned: readNumber(entry.planned), actual: readNumber(entry.actual) };
    };
    const subtotals = rawSubtotals !== null && typeof rawSubtotals === 'object' && Object.keys(rawSubtotals).length > 0
        ? {
            cash: subtotal(rawSubtotals.cash),
            card: subtotal(rawSubtotals.card),
            total: subtotal(rawSubtotals.total)
        }
        : legacySubtotals(basis, planned, actual);
    const record = {
        month: readText(row.month),
        cycle: { start: readText(row.cycle_start), end: readText(row.cycle_end) },
        basis,
        status: readText(row.status, 'closed') === 'provisional' ? 'provisional' : 'closed',
        planned,
        actual,
        variance: readNumber(row.variance),
        varianceBps: readOptionalNumber(row.variance_bps) ?? null,
        categories,
        subtotals,
        note: readOptionalText(row.note) ?? null,
        openCommitments: readNumber(row.open_commitments),
        warnings: readJson(row.warnings, [])
    };
    const closedAt = readOptionalText(row.closed_at);
    if (closedAt !== undefined)
        record.closedAt = closedAt;
    const transactions = readJson(row.transactions, null);
    if (Array.isArray(transactions))
        record.transactions = transactions;
    const commitments = readJson(row.commitments, null);
    if (Array.isArray(commitments))
        record.commitments = commitments;
    return record;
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
function rolloverFromRow(row) {
    const envelope = {
        category: readText(row.category),
        mode: rolloverMode(row.mode),
        baseCeiling: readNumber(row.base_ceiling),
        startMonth: readText(row.start_month),
        history: readJson(row.history, [])
    };
    const cap = readOptionalNumber(row.cap);
    if (cap !== undefined)
        envelope.cap = cap;
    const reserveAccountId = readOptionalText(row.reserve_account_id);
    if (reserveAccountId !== undefined)
        envelope.reserveAccountId = reserveAccountId;
    if (typeof row.sweeps === 'string' && row.sweeps.length > 0) {
        envelope.sweeps = readJson(row.sweeps, []);
    }
    return envelope;
}
function rolloverMode(value) {
    if (value === 'surplus' || value === 'full')
        return value;
    return 'none';
}
function debtFromRow(row) {
    const debt = {
        id: readText(row.id),
        name: readText(row.name),
        balance: readNumber(row.balance),
        monthlyRateBps: readNumber(row.monthly_rate_bps),
        minimumPayment: readNumber(row.minimum_payment)
    };
    const active = readOptionalNumber(row.active);
    if (active !== undefined)
        debt.active = readBoolean(row.active, true);
    const dueDay = readOptionalNumber(row.due_day);
    const recurringId = readOptionalText(row.recurring_id);
    if (dueDay !== undefined)
        debt.dueDay = dueDay;
    if (recurringId !== undefined)
        debt.recurringId = recurringId;
    return debt;
}
function categoryFromRow(row) {
    const category = {
        value: readText(row.value),
        flow: readJson(row.flow, []).filter((flow) => flow === 'income' || flow === 'expense'),
        builtin: readBoolean(row.builtin, false)
    };
    const label = readOptionalText(row.label);
    if (label !== undefined)
        category.label = label;
    if (row.group === 'debt')
        category.group = 'debt';
    return category;
}
//# sourceMappingURL=aggregates.js.map