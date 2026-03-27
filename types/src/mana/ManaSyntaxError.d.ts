export default class ManaSyntaxError extends SyntaxError {
    /**
     * @param {ManaTemplate} template
     * @param {number} index
     * @param {number} span
     * @param {string} [message = 'Whoops! There was a syntax error.']
     * @param {ErrorOptions} [options]
     */
    constructor(template: ManaTemplate, index: number, span: number, message?: string, options?: ErrorOptions);
    /**
     * @readonly
     * @type {string}
     */
    readonly get name(): string;
    stack: string;
}
import type { ManaTemplate } from '#mana';
//# sourceMappingURL=ManaSyntaxError.d.ts.map