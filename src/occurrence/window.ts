/**
 * Base comum de vigência: previsão e recorrência usam as mesmas regras de
 * janela e de exclusão.
 */

/**
 * `date` está dentro de `[startsOn, endsOn]`. Os dois extremos são
 * inclusivos: a data de início e a data de fim valem. `endsOn` ausente ou
 * vazio não fecha a janela, então só o limite inferior conta.
 */
export function withinWindow(
	date: string,
	startsOn: string,
	endsOn: string | undefined
): boolean {
	if (date < startsOn) return false;
	return endsOn ? date <= endsOn : true;
}

/** A data está na lista de exclusões. Ausente ou vazia, nada está excluído. */
export function isExcluded(date: string, excludedDates: readonly string[] | undefined): boolean {
	return excludedDates?.includes(date) ?? false;
}
