import { expect, test } from 'bun:test';
import { diaDaSemana } from '../calendar';
import {
	aplicavelNoMes,
	aplicarASerie,
	contaNaProjecao,
	definirValorDoDia,
	desvincularPagamento,
	excluirOcorrencia,
	marcarDiaPago,
	ocorreNoDia,
	reverterDia,
	rotuloDiasSemana,
	statusNoDia,
	valorNoDia,
	type Forecast
} from './forecast';

test('a previsão ocorre na frequência e o dia pago não volta para o saldo', () => {
	expect(rotuloDiasSemana([0, 1, 2, 3, 4, 5, 6])).toBe('Semanal');
	expect(rotuloDiasSemana([1, 2, 3, 4, 5])).toBe('Dias Úteis');
	expect(rotuloDiasSemana([1, 3])).toBe('Diário');

	const once: Forecast = {
		id: 'p',
		name: 'Conserto',
		amount: 8000,
		type: 'saida',
		frequency: 'pontual',
		date: '2026-03-01',
		category: 'outros'
	};
	expect(ocorreNoDia(once, '2026-03-01')).toBe(true);
	expect(ocorreNoDia(once, '2026-03-02')).toBe(false);
	expect(contaNaProjecao(once, '2026-03-04', '2026-03-04')).toBe(true);
	expect(contaNaProjecao(once, '2026-03-01', '2026-03-04')).toBe(false);
	expect(statusNoDia(once, '2026-03-01', '2026-03-04')).toBe('atrasada');

	const mensal: Forecast = {
		id: 'm',
		name: 'Curso',
		amount: 20000,
		type: 'saida',
		frequency: 'mensal',
		date: '2026-01-31',
		endsOn: '2026-04-10',
		category: 'educacao'
	};
	expect(ocorreNoDia(mensal, '2026-02-28')).toBe(false);
	expect(aplicavelNoMes(mensal, '2026-02')).toBe(false);
	expect(ocorreNoDia(mensal, '2026-03-31')).toBe(true);
	expect(aplicavelNoMes(mensal, '2026-03')).toBe(true);
	const withoutMarch = excluirOcorrencia(mensal, '2026-03-31');
	expect(ocorreNoDia(withoutMarch, '2026-03-31')).toBe(false);
	expect(aplicavelNoMes(withoutMarch, '2026-03')).toBe(false);
	expect(ocorreNoDia(mensal, '2026-05-31')).toBe(false);

	const tuesday = '2026-03-03';
	expect(diaDaSemana(tuesday)).toBe(2);
	const lunch: Forecast = {
		id: 'd',
		name: 'Almoço',
		amount: 3500,
		type: 'saida',
		frequency: 'diario',
		weekdays: [2],
		date: '2026-03-01',
		category: 'alimentacao'
	};
	expect(aplicavelNoMes(lunch, '2026-03')).toBe(false);
	expect(ocorreNoDia(lunch, tuesday)).toBe(true);
	expect(ocorreNoDia(lunch, '2026-03-04')).toBe(false);
	const edited = definirValorDoDia(lunch, tuesday, 2500);
	expect(valorNoDia(edited, tuesday)).toBe(2500);
	expect(valorNoDia(edited, '2026-03-10')).toBe(3500);
	const paid = marcarDiaPago(edited, tuesday, 'txn-almoco');
	expect(statusNoDia(paid, tuesday, '2026-03-03')).toBe('paga');
	expect(contaNaProjecao(paid, tuesday, '2026-03-01')).toBe(false);
	expect(ocorreNoDia(paid, tuesday)).toBe(true);
	const reverted = reverterDia(paid, tuesday);
	expect(reverted.amountsByDay?.[tuesday]).toBe(2500);
	expect(statusNoDia(reverted, tuesday, '2026-03-03')).toBe('prevista');
	expect(desvincularPagamento([paid], 'txn-almoco')[0].statusByDay?.[tuesday]).toBeUndefined();

	const series = aplicarASerie(edited, { ...edited, amount: 4000, name: 'Almoço novo' });
	expect(series.amount).toBe(4000);
	expect(series.amountsByDay).toBeUndefined();
	expect(series.id).toBe('d');
});
