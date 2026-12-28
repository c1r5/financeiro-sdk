import type { Settings } from '../settings/settings';
import type { Account } from '../ledger/domain/account';
import type { Transaction } from '../ledger/domain/transaction';
import type { Card } from '../card/card';
import type { Recurring } from '../recurring/recurring';
import type { Forecast } from '../forecast/forecast';
import type { CategoryBudget } from '../budget/consumption';
import type { Fund } from '../fund/fund';
import type { PlannedDebt } from '../debt/plan';
import type { Category } from '../categories/catalog';
import type {
	CloseRecord,
	NetWorthAsset,
	NetWorthSnapshot,
	ReserveTarget,
	StoredRollover
} from '../document/schema';
import type { LedgerRepository } from '../ledger/ports/ledger-repository';

/**
 * Coleção de agregados com `id` próprio. A ordem de `list` é a dos dados:
 * `createdAt` crescente e, no empate, `id` crescente. `save` insere ou
 * substitui, então o cliente chama sem consultar antes.
 */
export interface Collection<T> {
	list(): Promise<T[]>;
	find(id: string): Promise<T | null>;
	save(item: T): Promise<void>;
	remove(id: string): Promise<void>;
}

/**
 * Coleção cuja chave é um campo do próprio objeto, não o `id`. Serve para o
 * teto por categoria, o fechamento por mês e o envelope de rollover. A chave
 * de cada uso aparece na documentação da propriedade em `Storage`.
 */
export interface KeyedCollection<T> {
	list(): Promise<T[]>;
	find(key: string): Promise<T | null>;
	save(item: T): Promise<void>;
	remove(key: string): Promise<void>;
}

/** Registro único. `read` devolve `null` enquanto nada foi gravado. */
export interface SingletonStore<T> {
	read(): Promise<T | null>;
	save(value: T): Promise<void>;
}

/** Lista sem chave. `save` substitui a lista inteira de uma vez. */
export interface ListStore<T> {
	read(): Promise<T[]>;
	save(values: T[]): Promise<void>;
}

export interface IdempotencyRecord {
	command: string;
	result: string;
}

export interface IdempotencyStore {
	find(key: string): Promise<IdempotencyRecord | null>;
	save(key: string, record: IdempotencyRecord): Promise<void>;
}

/**
 * Persistência do domínio, agrupada por agregado. O SDK recebe esta porta e
 * devolve objetos: nenhum serviço de aplicação conhece a estratégia por trás.
 *
 * `transaction` roda `work` numa transação do meio e devolve o resultado. Uma
 * chamada aninhada junta na transação externa, então o cliente pode compor
 * operações sem se preocupar com o nível em que está. Falha em `work`
 * desfaz o que a transação externa escreveu.
 */
export interface Storage {
	/** Contas e lançamentos. A mesma porta que os serviços do ledger recebem. */
	ledger: LedgerRepository;
	settings: SingletonStore<Settings>;
	cards: Collection<Card>;
	recurrings: Collection<Recurring>;
	forecasts: Collection<Forecast>;
	/** Chave: `category`. */
	budgets: KeyedCollection<CategoryBudget>;
	funds: Collection<Fund>;
	/** Metas de cobertura. Lista vazia significa nenhuma meta gravada. */
	reserves: ListStore<ReserveTarget>;
	networth: Collection<NetWorthAsset>;
	/** Chave: `month`; grava fotografias com composição imutável. */
	networthSnapshots: KeyedCollection<NetWorthSnapshot>;
	/** Chave: `month`. */
	closes: KeyedCollection<CloseRecord>;
	/** Chave: `category`. */
	rollovers: KeyedCollection<StoredRollover>;
	debtPlans: Collection<PlannedDebt>;
	/** Catálogo em vigor. `save` substitui o catálogo inteiro. */
	categories: ListStore<Category>;
	idempotency: IdempotencyStore;
	transaction<T>(work: (storage: Storage) => Promise<T>): Promise<T>;
	close(): Promise<void>;
}

/**
 * Passo de migração do cliente, aplicado na mesma escada do SDK. `version`
 * precisa ser maior que a versão de esquema do SDK, para o passo do cliente
 * não colidir com um passo interno futuro.
 */
export interface SchemaMigration {
	version: number;
	statements: readonly string[];
}

/**
 * Costura de banco. `open` devolve a porta pronta, com o esquema criado e a
 * escada de migração aplicada. Uma estratégia nova (PostgreSQL, por exemplo)
 * implementa esta forma e mora no próprio diretório, sem tocar no núcleo.
 */
export interface StorageStrategy<Config> {
	readonly name: string;
	open(config: Config): Promise<Storage>;
}
