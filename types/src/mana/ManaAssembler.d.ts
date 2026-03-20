export default class ManaAssembler {
    /**
     * @param {ManaTemplate} template
     * @param {ManaToken[]} tokens
     */
    constructor(template: ManaTemplate, tokens: ManaToken[]);
    /**
     * @private
     * @readonly
     * @type {ManaAssembly}
     */
    private readonly _assembly;
    /**
     * @private
     * @type {boolean}
     */
    private _done;
    /**
     * @private
     * @readonly
     * @type {ManaTemplate}
     */
    private readonly _template;
    /**
     * @private
     * @readonly
     * @type {ManaToken[]}
     */
    private readonly _tokens;
    /**
     * @returns {ManaAssembly}
     */
    assemble(): ManaAssembly;
    /**
     * @private
     * @param {string} prefix
     * @param {ManaToken} token
     * @param {number} [indent = 0]
     * @returns {(string | [code: string, decorators: Record<string, ManaDecorator[]>])?}
     */
    private _covert;
}
import type { ManaAssembly } from '#~';
import type { ManaTemplate } from '#mana';
import type { ManaToken } from '#~';
//# sourceMappingURL=ManaAssembler.d.ts.map