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
    readonly hash: string;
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
     * @type {boolean}
     */
    private _stale;
    /**
     * @private
     * @readonly
     * @type {URL}
     */
    private readonly _url;
    /**
     * @readonly
     * @type {string}
     */
    readonly get source(): string;
    /**
     * @param {ManaTemplate} template
     * @returns {ManaAssembly}
     */
    assemble(template: ManaTemplate): ManaAssembly;
    /**
     * @param {ManaTemplate} template
     * @returns {ManaRenderFunction}
     */
    compile(template: ManaTemplate): ManaRenderFunction;
    /**
     * @param {string} source
     * @param {ManaTemplateOptions} [options]
     */
    test(source: string, options?: ManaTemplateOptions): boolean;
    /**
     * @param {ManaTemplate} template
     * @param {number} [start]
     * @param {ManaTokenizerOptions} [options]
     * @returns {ManaToken[]}
     */
    tokenize(template: ManaTemplate, start?: number, options?: ManaTokenizerOptions): ManaToken[];
    /**
     * @returns {void}
     */
    _refresh(): void;
}
import type { ManaTemplate } from '#mana';
import type { ManaAssembly } from '#~';
import type { ManaRenderFunction } from '#~';
import type { ManaTemplateOptions } from '#~';
import type { ManaTokenizerOptions } from '#~';
import type { ManaToken } from '#~';
import type { ManaCacheManager } from '#mana';
//# sourceMappingURL=ManaCache.d.ts.map