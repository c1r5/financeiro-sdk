import { weekday, daysInMonth, parts } from '../calendar';
export function amountOnDay(forecast, date) {
    if (forecast.frequency !== 'daily')
        return forecast.amount;
    return forecast.amountsByDay?.[date] ?? forecast.amount;
}
/** Ocorrência de calendário. Dia pago continua na série; dia excluído não. */
export function occursOnDay(forecast, date) {
    if (forecast.frequency === 'once')
        return date === forecast.date;
    if (forecast.excludedDates?.includes(date))
        return false;
    if (forecast.frequency === 'monthly') {
        if (date < forecast.date)
            return false;
        if (forecast.endsOn && date > forecast.endsOn)
            return false;
        return parts(date).day === parts(forecast.date).day;
    }
    if (date < forecast.date)
        return false;
    return (forecast.weekdays ?? []).includes(weekday(date));
}
/**
 * Entra no saldo projetado. Pontual vencida conta em `startsOn`.
 * Diário já pago não entra de novo.
 */
export function countsInProjection(forecast, date, startsOn) {
    if (forecast.frequency === 'once') {
        const effective = forecast.date < startsOn ? startsOn : forecast.date;
        return date === effective;
    }
    if (forecast.frequency === 'daily' && forecast.statusByDay?.[date] === 'paid')
        return false;
    return occursOnDay(forecast, date);
}
export function statusOnDay(forecast, date, today) {
    if (!occursOnDay(forecast, date))
        return null;
    if (forecast.frequency === 'daily' && forecast.statusByDay?.[date] === 'paid')
        return 'paid';
    if (date < today)
        return 'overdue';
    return 'scheduled';
}
/** Diário fica de fora: não é um valor mensal único. */
export function occursInMonth(forecast, monthRef) {
    if (forecast.frequency === 'daily')
        return false;
    if (forecast.frequency === 'monthly') {
        if (monthRef < forecast.date.slice(0, 7))
            return false;
        const [year, month] = monthRef.split('-').map(Number);
        const day = parts(forecast.date).day;
        if (day > daysInMonth(year, month))
            return false;
        const occurrence = `${monthRef}-${forecast.date.slice(-2)}`;
        if (forecast.endsOn && occurrence > forecast.endsOn)
            return false;
        if (forecast.excludedDates?.includes(occurrence))
            return false;
        return true;
    }
    return forecast.date.slice(0, 7) === monthRef;
}
export function excludeOccurrence(forecast, date) {
    return {
        ...forecast,
        excludedDates: [...(forecast.excludedDates ?? []), date]
    };
}
export function setDayAmount(forecast, date, amount) {
    return {
        ...forecast,
        amountsByDay: { ...forecast.amountsByDay, [date]: amount }
    };
}
export function applyToSeries(original, edited) {
    const series = { ...edited, id: original.id };
    delete series.amountsByDay;
    return series;
}
export function markDayPaid(forecast, date, transactionId) {
    return {
        ...forecast,
        statusByDay: { ...forecast.statusByDay, [date]: 'paid' },
        paymentsByDay: { ...forecast.paymentsByDay, [date]: transactionId }
    };
}
export function revertDay(forecast, date) {
    const statusByDay = { ...forecast.statusByDay };
    const paymentsByDay = { ...forecast.paymentsByDay };
    delete statusByDay[date];
    delete paymentsByDay[date];
    return { ...forecast, statusByDay, paymentsByDay };
}
export function unlinkForecastPayment(forecasts, transactionId) {
    let changed = false;
    const updated = forecasts.map((item) => {
        const days = Object.entries(item.paymentsByDay ?? {})
            .filter(([, id]) => id === transactionId)
            .map(([day]) => day);
        if (days.length === 0)
            return item;
        changed = true;
        return days.reduce((current, day) => revertDay(current, day), item);
    });
    return changed ? updated : forecasts;
}
//# sourceMappingURL=forecast.js.map