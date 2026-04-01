export default class ManaAssembler {
    /**
     * @param {ManaTemplate} template
     * @param {ManaToken[]} tokens
     */
    constructor(template: ManaTemplate, tokens: ManaToken[]);
    /**
     * @private
     * @type {ManaAssembly | undefined}
     */
    private _assembly;
    /**
     * @private
     * @type {number}
     */
    private _decorator;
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
     * @private
     * @type {string}
     */
    private get _decoratorPrefix();
    /**
     * @private
     * @type {string}
     */
    private get _helperPrefix();
    /**
     * @private
     * @type {string}
     */
    private get _outputPrefix();
    /**
     * @private
     * @type {string}
     */
    private get _templatePrefix();
    _done: boolean;
    /**
     * @returns {ManaAssembly}
     */
    assemble(): ManaAssembly;
    /**
     * @private
     * @param {ManaToken} token
     * @param {number} [indent = 0]
     * @returns {ManaAssemblyBlock?}
     */
    private _convert;
    /**
     * @private
     * @param {ManaBlockToken} token
     * @param {number} indent
     * @returns {ManaAssemblyBlock}
     */
    private _convertBlock;
    /**
     * @private
     * @param {ManaExpressionToken} token
     * @param {number} indent
     * @returns {ManaAssemblyBlock?}
     */
    private _convertExpression;
    /**
     * @param {ManaExtendToken} token
     * @param {number} indent
     * @returns {ManaAssemblyBlock}
     */
    _convertExtend(token: ManaExtendToken, indent: number): ManaAssemblyBlock;
    /**
     * @param {ManaIncludeToken} token
     * @param {number} indent
     * @returns {ManaAssemblyBlock}
     */
    _convertInclude(token: ManaIncludeToken, indent: number): ManaAssemblyBlock;
    /**
     * @private
     * @param {ManaToken} token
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
    /**
     * @private
     * @param {ManaScriptToken} token
     * @param {number} indent
     * @returns {ManaAssemblyBlock?}
     */
    private _convertScript;
    /**
     * @private
     * @param {ManaSectionToken} token
     * @param {number} indent
     * @returns {ManaAssemblyBlock?}
     */
    private _convertSection;
    /**
     * @returns {ManaAssembly}
     */
    _generate(tokens?: ManaToken[], indent?: number): ManaAssembly;
}
import type { ManaAssembly } from '#~';
import type { ManaExtendToken } from '#~';
import type { ManaAssemblyBlock } from '#~';
import type { ManaIncludeToken } from '#~';
import type { ManaToken } from '#~';
import type { ManaTemplate } from '#mana';
//# sourceMappingURL=ManaAssembler.d.ts.map