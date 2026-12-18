/**
 * Efeito da linha no caixa (contas corrente), ou `null` quando a linha não
 * posta em conta corrente nenhuma: compra no cartão, lançamento em conta de
 * poupança, transferência entre duas contas que não são corrente. Poupança não
 * é caixa; `invoice-payment` é, porque debita a conta corrente.
 *
 * Transferência corrente para corrente devolve `0`: a linha mexe no caixa,
 * ainda que o total não mude.
 */
function cashEffect(t, checkingIds) {
    if (t.type === 'card-expense')
        return null;
    const sourceIsChecking = checkingIds.has(t.accountId);
    if (t.type === 'transfer') {
        const destinationIsChecking = t.destinationAccountId != null && checkingIds.has(t.destinationAccountId);
        if (!sourceIsChecking && !destinationIsChecking)
            return null;
        if (!sourceIsChecking)
            return t.amount;
        if (!destinationIsChecking)
            return -t.amount;
        return 0;
    }
    if (!sourceIsChecking)
        return null;
    if (t.type === 'income')
        return t.amount;
    return -t.amount;
}
/**
 * Efeito da linha no saldo disponível como número, com `0` para a linha que não
 * mexe no caixa. É o delta agregado das contas correntes, não o saldo por
 * conta de `balanceAfterEach`.
 */
export function availableBalanceDelta(t, checkingIds) {
    return cashEffect(t, checkingIds) ?? 0;
}
/**
 * Saldo de cada conta logo após cada lançamento, na ordem recebida. Todas as
 * contas entram com o `openingBalance`, inclusive poupança e inativas; conta
 * ausente começa em 0. `card-expense` devolve `null` e não altera saldo.
 * Transferência devolve o saldo da origem após o débito e credita o destino
 * para as linhas seguintes. Inclui linha futura: quem chama decide o recorte.
 * A ordem é contrato de quem chama: `createdAt ASC, id ASC`.
 */
export function balanceAfterEach(accounts, transactionsAsc) {
    const balances = new Map();
    for (const account of accounts) {
        balances.set(account.id, account.openingBalance);
    }
    const map = new Map();
    for (const t of transactionsAsc) {
        if (t.type === 'card-expense') {
            map.set(t.id, null);
            continue;
        }
        if (t.type === 'transfer') {
            const sourceBalance = (balances.get(t.accountId) ?? 0) - t.amount;
            balances.set(t.accountId, sourceBalance);
            map.set(t.id, sourceBalance);
            if (t.destinationAccountId != null) {
                const destinationBalance = (balances.get(t.destinationAccountId) ?? 0) + t.amount;
                balances.set(t.destinationAccountId, destinationBalance);
            }
            continue;
        }
        const current = balances.get(t.accountId) ?? 0;
        const next = t.type === 'income' ? current + t.amount : current - t.amount;
        balances.set(t.accountId, next);
        map.set(t.id, next);
    }
    return map;
}
//# sourceMappingURL=available-balance.js.map