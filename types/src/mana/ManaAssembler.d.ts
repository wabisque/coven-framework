export default class ManaAssembler {
    /**
     * @param {ManaEngine} engine
     * @param {string} template
     */
    constructor(engine: ManaEngine, template: string);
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
     * @type {ManaTokenizer}
     */
    private readonly _tokenizer;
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
import type { ManaEngine } from '#mana';
//# sourceMappingURL=ManaAssembler.d.ts.map