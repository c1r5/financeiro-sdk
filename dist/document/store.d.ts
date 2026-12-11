/**
 * Porta de persistência do documento. O SDK não escolhe o meio: localStorage
 * e arquivo implementam a mesma forma, um síncrono e o outro não.
 */
export interface DocumentStore {
    read(): Promise<string | null>;
    write(text: string): Promise<void>;
    remove(): Promise<void>;
}
