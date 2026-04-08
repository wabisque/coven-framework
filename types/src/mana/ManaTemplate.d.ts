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
     * @overload
     * @param {ManaToken[]} tokens
     * @returns {ManaAssembly}
     *
     * @overload
     * @param {number} [start]
     * @returns {ManaAssembly}
     *
     * @param {number | ManaToken[]} [target]
     * @returns {ManaAssembly}
     */
    assemble(tokens: ManaToken[]): ManaAssembly;
    /**
     * @overload
     * @param {ManaToken[]} tokens
     * @returns {ManaAssembly}
     *
     * @overload
     * @param {number} [start]
     * @returns {ManaAssembly}
     *
     * @param {number | ManaToken[]} [target]
     * @returns {ManaAssembly}
     */
    assemble(start?: number | undefined): ManaAssembly;
    /**
     * @overload
     * @param {ManaAssembly} assembly
     * @returns {ManaRenderFunction}
     *
     * @overload
     * @param {number} [start]
     * @returns {ManaRenderFunction}
     *
     * @param {number | ManaAssembly} [target]
     * @returns {ManaRenderFunction}
     */
    compile(assembly: ManaAssembly): ManaRenderFunction;
    /**
     * @overload
     * @param {ManaAssembly} assembly
     * @returns {ManaRenderFunction}
     *
     * @overload
     * @param {number} [start]
     * @returns {ManaRenderFunction}
     *
     * @param {number | ManaAssembly} [target]
     * @returns {ManaRenderFunction}
     */
    compile(start?: number | undefined): ManaRenderFunction;
    /**
     * @param {string} source
     * @param {Pick<ManaTemplateOptions, 'sections' | 'inserts' | 'raw'>} [options = {}]
     */
    extend(source: string, options?: Pick<ManaTemplateOptions, "sections" | "inserts" | "raw">): string;
    /**
     * @param {string} source
     * @param {Pick<ManaTemplateOptions, 'data' | 'raw'>} [options = {}]
     */
    include(source: string, options?: Pick<ManaTemplateOptions, "data" | "raw">): string;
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
     * @param {Pick<ManaTokenizerOptions,  'scope' | 'breakpoint' | 'fallback' | 'ignore'>} [options = {}]
     * @returns {ManaToken?}
     */
    sample(index: number, options?: Pick<ManaTokenizerOptions, "scope" | "breakpoint" | "fallback" | "ignore">): ManaToken | null;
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
     * @param {Pick<ManaTemplateOptions, 'data' | 'sections' | 'inserts' | 'raw'>} [options = {}]
     */
    _join(source: string, options?: Pick<ManaTemplateOptions, "data" | "sections" | "inserts" | "raw">): string;
}
import type { ManaSectionPlaceholder } from '#~';
import type { ManaToken } from '#~';
import type { ManaAssembly } from '#~';
import type { ManaRenderFunction } from '#~';
import type { ManaTemplateOptions } from '#~';
import type { ManaPosition } from '#~';
import { ManaView } from '#mana';
import type { ManaTokenizerOptions } from '#~';
import type { ManaDirective } from '#mana';
import type { ManaEngine } from '#mana';
import type { ManaCache } from '#mana';
//# sourceMappingURL=ManaTemplate.d.ts.map