import type { Forecast } from '../forecast/forecast';
import type { Recurring } from '../recurring/recurring';
/** Previsão mensal que começa no dia 31: fevereiro não tem o dia e fica de fora. */
export declare const MONTHLY_FROM_DAY_31: Forecast;
/** Previsão diária de dias úteis com a quarta-feira `2026-03-04` excluída. */
export declare const BUSINESS_DAYS_WITH_EXCLUSION: Forecast;
/**
 * Recorrência e previsão com a mesma vigência, `[2026-01-01, 2026-05-10]` no
 * dia 15. Dentro da janela as duas aceitam; depois do fim as duas recusam.
 */
export declare const SHARED_WINDOW_INSIDE = "2026-04-15";
export declare const SHARED_WINDOW_OUTSIDE = "2026-05-15";
export declare const sharedWindowRecurring: Recurring;
export declare const sharedWindowForecast: Forecast;
