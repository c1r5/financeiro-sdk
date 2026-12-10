import { type Recurring } from './recurring';
/**
 * Reajuste de recorrência. Muda só o que veio em `changes` e nunca toca nos
 * mapas de pagamento: mês já `paid` guarda o valor pago da época, e a
 * expectativa nova vale para os meses ainda em aberto. `endsOn: null` remove o
 * fim de vigência; `undefined` não mexe. Não consulta `active`: remover não
 * apaga o registro, e editar o nome de uma recorrência removida continua sendo
 * uma correção de dados, não uma reativação.
 */
export declare function editRecurring(recurring: Recurring, changes: {
    name?: string;
    expectedAmount?: number;
    category?: string;
    dueDay?: number;
    endsOn?: string | null;
}): Recurring;
/**
 * Remoção lógica: `active: false` e `removedAt` com a data de `asOf`. O
 * histórico fica inteiro (`statusByMonth`, `paymentsByMonth` e os mapas da data
 * e do valor efetivamente pagos). `pendingInCurrentMonth` avisa o cliente quando
 * o mês de `asOf` tem ocorrência em aberto, para ele pedir confirmação. Remover
 * de novo é no-op: preserva o `removedAt` original e não há pendência a avisar.
 */
export declare function removeRecurring(recurring: Recurring, options: {
    asOf: string;
}): {
    recurring: Recurring;
    pendingInCurrentMonth: boolean;
};
