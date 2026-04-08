export default class ManaCache {
    /**
     * @param {ManaCacheManager} manager
     * @param {string} source
     * @param {ManaTemplateOptions} [options = {}]
     */
    constructor(manager: ManaCacheManager, source: string, options?: ManaTemplateOptions);
    /**
     * @readonly
     * @type {string}
     */
    readonly handle: string;
    /**
     * @readonly
     * @type {string}
     */
    readonly hash: string;
    /**
     * @readonly
     * @type {string}
     */
    readonly location: string;
    /**
     * @readonly
     * @type {string?}
     */
    readonly name: string | null;
    /**
     * @readonly
     * @type {string}
     */
    readonly path: string;
    /**
     * @readonly
     * @type {boolean}
     */
    readonly raw: boolean;
    /**
     * @private
     * @type {ManaAssembly | undefined}
     */
    private _assembly;
    /**
     * @private
     * @readonly
     * @type {ManaCacheManager}
     */
    private readonly _manager;
    /**
     * @private
     * @type {number}
     */
    private _marker;
    /**
     * @private
     * @type {number}
     */
    private _mtime;
    /**
     * @private
     * @readonly
     * @type {URL}
     */
    private readonly _pointer;
    /**
     * @private
     * @readonly
     * @type {StatsListener}
     */
    private readonly _pointerWatcher;
    /**
     * @private
     * @type {ManaRenderFunction | undefined}
     */
    private _renderer;
    /**
     * @private
     * @type {string}
     */
    private _source;
    /**
     * @private
     * @readonly
     * @type {URL}
     */
    private readonly _url;
    /**
     * @private
     * @readonly
     * @type {StatsListener}
     */
    private readonly _urlWatcher;
    /**
     * @readonly
     * @type {string}
     */
    readonly get source(): string;
    /**
     * @overload
     * @param {ManaTemplate} template
     * @param {ManaToken[]} tokens
     * @returns {ManaAssembly}
     *
     * @overload
     * @param {ManaTemplate} template
     * @param {number} [start]
     * @returns {ManaAssembly}
     *
     * @param {ManaTemplate} template
     * @param {number | ManaToken[]} [target]
     * @returns {ManaAssembly}
     */
    assemble(template: ManaTemplate, tokens: ManaToken[]): ManaAssembly;
    /**
     * @overload
     * @param {ManaTemplate} template
     * @param {ManaToken[]} tokens
     * @returns {ManaAssembly}
     *
     * @overload
     * @param {ManaTemplate} template
     * @param {number} [start]
     * @returns {ManaAssembly}
     *
     * @param {ManaTemplate} template
     * @param {number | ManaToken[]} [target]
     * @returns {ManaAssembly}
     */
    assemble(template: ManaTemplate, start?: number | undefined): ManaAssembly;
    /**
     * @overload
     * @param {ManaTemplate} template
     * @param {ManaAssembly} assembly
     * @returns {ManaRenderFunction}
     *
     * @overload
     * @param {ManaTemplate} template
     * @param {number} [start]
     * @returns {ManaRenderFunction}
     *
     * @param {ManaTemplate} template
     * @param {number | ManaAssembly} [target]
     * @returns {ManaRenderFunction}
     */
    compile(template: ManaTemplate, assembly: ManaAssembly): ManaRenderFunction;
    /**
     * @overload
     * @param {ManaTemplate} template
     * @param {ManaAssembly} assembly
     * @returns {ManaRenderFunction}
     *
     * @overload
     * @param {ManaTemplate} template
     * @param {number} [start]
     * @returns {ManaRenderFunction}
     *
     * @param {ManaTemplate} template
     * @param {number | ManaAssembly} [target]
     * @returns {ManaRenderFunction}
     */
    compile(template: ManaTemplate, start?: number | undefined): ManaRenderFunction;
    /**
     * @param {string} source
     * @param {ManaTemplateOptions} [options]
     */
    test(source: string, options?: ManaTemplateOptions): boolean;
    /**
     * @param {ManaTemplate} template
     * @param {number} [start = 0]
     * @param {ManaTokenizerOptions} [options = {}]
     * @returns {ManaToken[]}
     */
    tokenize(template: ManaTemplate, start?: number, options?: ManaTokenizerOptions): ManaToken[];
    /**
     * @returns {void}
     */
    _hydrate(): void;
    /**
     * @returns {void}
     */
    _load(): void;
    /**
     * @returns {void}
     */
    _refresh(): void;
    _save(): void;
}
import type { ManaTemplate } from '#mana';
import type { ManaToken } from '#~';
import type { ManaAssembly } from '#~';
import type { ManaRenderFunction } from '#~';
import type { ManaTemplateOptions } from '#~';
import type { ManaTokenizerOptions } from '#~';
import type { ManaCacheManager } from '#mana';
//# sourceMappingURL=ManaCache.d.ts.map