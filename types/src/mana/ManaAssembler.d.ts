export default class ManaAssembler {
    /**
     * @param {ManaTemplate} template
     * @param {ManaToken[]} tokens
     * @param {ManaAssemblerOptions} [options = {}]
     */
    constructor(template: ManaTemplate, tokens: ManaToken[], options?: ManaAssemblerOptions);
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
     * @type {Record<string, string[][]>}
     */
    private readonly _inserts;
    /**
     * @private
     * @readonly
     * @type {Record<string, ManaSectionGenerator[]>}
     */
    private readonly _sections;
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
    private get _bufferPrefix();
    /**
     * @private
     * @type {string}
     */
    private get _decoratorPrefix();
    /**
     * @private
     * @type {string}
     */
    private get _extensionPrefix();
    /**
     * @private
     * @type {string}
     */
    private get _helperPrefix();
    /**
     * @private
     * @type {string}
     */
    private get _insertPrefix();
    /**
     * @private
     * @type {string}
     */
    private get _outputPrefix();
    /**
     * @private
     * @type {string}
     */
    private get _parentPrefix();
    /**
     * @private
     * @type {string}
     */
    private get _sectionPrefix();
    /**
     * @private
     * @type {string}
     */
    private get _stackPrefix();
    /**
     * @private
     * @type {string}
     */
    private get _subinsertPrefix();
    /**
     * @private
     * @type {string}
     */
    private get _subsectionPrefix();
    /**
     * @private
     * @type {string}
     */
    private get _templatePrefix();
    /**
     * @private
     * @type {string}
     */
    private get _yieldPrefix();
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
     * @param {ManaAppendToken} token
     * @param {number} indent
     * @returns {ManaAssemblyBlock?}
     */
    private _convertAppend;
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
     * @param {ManaParentToken} token
     * @param {number} indent
     * @returns {ManaAssemblyBlock?}
     */
    private _convertParent;
    /**
     * @private
     * @param {ManaPhraseToken} token
     * @param {number} indent
     * @returns {ManaAssemblyBlock}
     */
    private _convertPhrase;
    /**
     * @private
     * @param {ManaPrependToken} token
     * @param {number} indent
     * @returns {ManaAssemblyBlock?}
     */
    private _convertPrepend;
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
     * @param {ManaStackToken} token
     * @param {number} indent
     * @returns {ManaAssemblyBlock}
     */
    _convertStack(token: ManaStackToken, indent: number): ManaAssemblyBlock;
    /**
     * @param {ManaYieldToken} token
     * @param {number} indent
     * @returns {ManaAssemblyBlock}
     */
    _convertYield(token: ManaYieldToken, indent: number): ManaAssemblyBlock;
    /**
     * @param {ManaToken[]} [tokens = this._tokens]
     * @param {number} [indent = 0]
     * @param {ManaAssemblerGenerateOptions} [options = {}]
     * @returns {ManaAssembly}
     */
    _generate(tokens?: ManaToken[], indent?: number, options?: ManaAssemblerGenerateOptions): ManaAssembly;
}
import type { ManaAssembly } from '#~';
import type { ManaExtendToken } from '#~';
import type { ManaAssemblyBlock } from '#~';
import type { ManaIncludeToken } from '#~';
import type { ManaStackToken } from '#~';
import type { ManaYieldToken } from '#~';
import type { ManaToken } from '#~';
import type { ManaAssemblerGenerateOptions } from '#~';
import type { ManaTemplate } from '#mana';
import type { ManaAssemblerOptions } from '#~';
//# sourceMappingURL=ManaAssembler.d.ts.map