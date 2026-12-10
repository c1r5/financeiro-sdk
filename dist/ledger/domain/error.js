export class DomainError extends Error {
    code;
    constructor(code) {
        super(code);
        this.name = 'DomainError';
        this.code = code;
    }
}
//# sourceMappingURL=error.js.map