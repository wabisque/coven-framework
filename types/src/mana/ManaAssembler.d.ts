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
     * @param {ManaToken} token
     * @param {string} prefix
     * @param {number} [indent = 0]
     * @returns {ManaAssemblyBlock?}
     */
    private _convert;
    /**
     * @private
     * @param {string} prefix
     * @param {ManaBlockToken} token
     * @param {number} indent
     * @returns {ManaAssemblyBlock}
     */
    private _convertBlock;
    /**
     * @private
     * @param {ManaExpressionToken} token
     * @param {string} prefix
     * @param {number} indent
     * @returns {ManaAssemblyBlock?}
     */
    private _convertExpression;
    /**
     * @private
     * @param {ManaToken} token
     * @param {string} prefix
     * @param {number} indent
     * @returns {ManaAssemblyBlock?}
     */
    private _convertOther;
    /**
     * @private
     * @param {ManaPhraseToken} token
     * @param {number} indent
     * @returns {ManaAssemblyBlock}
     */
    private _convertPhrase;
}
import type { ManaAssembly } from '#~';
import type { ManaTemplate } from '#mana';
import type { ManaToken } from '#~';
//# sourceMappingURL=ManaAssembler.d.ts.map