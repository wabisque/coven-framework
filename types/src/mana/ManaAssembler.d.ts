export default class ManaAssembler {
    /**
     * @param {ManaEngine} engine
     * @param {ManaToken[]} tokens
     */
    constructor(engine: ManaEngine, tokens: ManaToken[]);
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
     * @type {readonly ManaToken[]}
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
import type { ManaEngine } from '#mana';
import type { ManaToken } from '#~';
//# sourceMappingURL=ManaAssembler.d.ts.map