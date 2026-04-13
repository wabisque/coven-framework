export default class ManaTemplate {
    /**
     * @param {ManaEngine} engine
     * @param {ManaCache} cache
     * @param {ManaTemplateOptions} [options = {}]
     */
    constructor(engine: ManaEngine, cache: ManaCache, options?: ManaTemplateOptions);
    /**
     * @readonly
     * @type {Record<string, *>}
     */
    readonly data: Record<string, any>;
    /**
     * @readonly
     * @type {Record<string, string[][]>}
     */
    readonly inserts: Record<string, string[][]>;
    /**
     * @readonly
     * @type {Record<string, (string | ManaSectionPlaceholder)[][]>}
     */
    readonly sections: Record<string, (string | ManaSectionPlaceholder)[][]>;
    /**
     * @private
     * @readonly
     * @type {ManaCache}
     */
    private readonly _cache;
    /**
     * @private
     * @readonly
     * @type {ManaEngine}
     */
    private readonly _engine;
    /**
     * @private
     * @readonly
     * @type {string[]}
     */
    private readonly _tracks;
    /**
     * @private
     * @type {ManaView | undefined}
     */
    private _view;
    /**
     * @readonly
     * @type {Record<string, *>}
     */
    readonly get dependencies(): Record<string, any>;
    /**
     * @readonly
     * @type {string}
     */
    readonly get hash(): string;
    /**
     * @readonly
     * @type {string?}
     */
    readonly get name(): string | null;
    /**
     * @readonly
     * @type {string}
     */
    readonly get path(): string;
    /**
     * @readonly
     * @type {string}
     */
    readonly get source(): string;
    /**
     * @returns {ManaAssembly}
     */
    assemble(): ManaAssembly;
    /**
     * @returns {ManaRenderFunction}
     */
    compile(): ManaRenderFunction;
    /**
     * @param {string} source
     * @param {ManaTemplateOptions} [options]
     */
    extend(source: string, options?: ManaTemplateOptions): string;
    /**
     * @param {string} source
     * @param {ManaTemplateOptions} [options = {}]
     */
    include(source: string, options?: ManaTemplateOptions): string;
    /**
     * @param {Record<string, *>} [state]
     * @returns {Record<string, *>}
     */
    inject(state?: Record<string, any>): Record<string, any>;
    /**
     * @param {number} number
     * @returns {string}
     */
    line(number: number): string;
    /**
     * @param {number} index
     * @returns {ManaPosition}
     */
    position(index: number): ManaPosition;
    /**
     * @returns {ManaView}
     */
    render(): ManaView;
    /**
     * @param {number} index
     * @param {ManaTokenizerOptions} [options = {}]
     * @returns {ManaToken?}
     */
    sample(index: number, options?: ManaTokenizerOptions): ManaToken | null;
    /**
     * @param {number} [start = 0]
     * @param {ManaTokenizerOptions} [options]
     */
    tokenize(start?: number, options?: ManaTokenizerOptions): ManaToken[];
    /**
     * @param {ManaDirective} directive
     * @returns {boolean}
     */
    uses(directive: ManaDirective): boolean;
    /**
     * @param {number} index
     * @param {ManaTokenizerOptions} [options = {}]
     * @returns {ManaToken?}
     */
    _escavate(index: number, options?: ManaTokenizerOptions): ManaToken | null;
    /**
     * @param {string} source
     * @param {ManaTemplateOptions} [options = {}]
     */
    _join(source: string, options?: ManaTemplateOptions): string;
}
import type { ManaSectionPlaceholder } from '#~';
import type { ManaAssembly } from '#~';
import type { ManaRenderFunction } from '#~';
import type { ManaTemplateOptions } from '#~';
import type { ManaPosition } from '#~';
import { ManaView } from '#mana';
import type { ManaTokenizerOptions } from '#~';
import type { ManaToken } from '#~';
import type { ManaDirective } from '#mana';
import type { ManaEngine } from '#mana';
import type { ManaCache } from '#mana';
//# sourceMappingURL=ManaTemplate.d.ts.map