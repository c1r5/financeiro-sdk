import type { TransactionCategory } from '../ledger/domain/transaction';

export type CategoryFlow = 'entrada' | 'saida';

export interface Category {
	value: TransactionCategory;
	label: string;
	flow: CategoryFlow[];
	group?: 'divida';
}

const META: Record<TransactionCategory, Omit<Category, 'value'>> = {
	salario: { label: 'Salário', flow: ['entrada'] },
	freelance: { label: 'Freelance', flow: ['entrada'] },
	rendimentos: { label: 'Rendimentos', flow: ['entrada'] },
	alimentacao: { label: 'Alimentação', flow: ['saida'] },
	mercado: { label: 'Mercado', flow: ['saida'] },
	farmacia: { label: 'Farmácia', flow: ['saida'] },
	saude: { label: 'Saúde', flow: ['saida'] },
	transporte: { label: 'Transporte', flow: ['saida'] },
	moradia: { label: 'Moradia', flow: ['saida'] },
	contas: { label: 'Contas & Consumo', flow: ['saida'] },
	assinaturas: { label: 'Assinaturas', flow: ['saida'] },
	lazer: { label: 'Lazer', flow: ['saida'] },
	educacao: { label: 'Educação', flow: ['saida'] },
	investimento: { label: 'Investimento', flow: ['saida'] },
	poupanca: { label: 'Poupança', flow: ['saida'] },
	divida: { label: 'Dívida', flow: ['saida'], group: 'divida' },
	impostos: { label: 'Impostos', flow: ['saida'], group: 'divida' },
	outros: { label: 'Outros', flow: ['entrada', 'saida'] },
	transferencia: { label: 'Transferência', flow: [] },
	'cartao-credito': { label: 'Cartão de Crédito', flow: [] }
};

const ORDER: TransactionCategory[] = [
	'salario',
	'freelance',
	'rendimentos',
	'alimentacao',
	'mercado',
	'farmacia',
	'saude',
	'transporte',
	'moradia',
	'contas',
	'assinaturas',
	'lazer',
	'educacao',
	'investimento',
	'poupanca',
	'divida',
	'impostos',
	'outros',
	'transferencia',
	'cartao-credito'
];

export const CATEGORIAS: Category[] = ORDER.map((value) => ({ value, ...META[value] }));

export function categoriasPorFluxo(flow: CategoryFlow): Category[] {
	return CATEGORIAS.filter((category) => category.flow.includes(flow));
}

export function labelCategoria(categoria: TransactionCategory): string {
	return META[categoria]?.label ?? categoria;
}

export function ehDivida(category: TransactionCategory | undefined): boolean {
	return category !== undefined && META[category]?.group === 'divida';
}
