export default class ManaTemplate {
    /**
     * @param {ManaEngine} engine
     * @param {string} target
     * @param {ManaTemplateOptions} [options]
     */
    constructor(engine: ManaEngine, target: string, { data, raw }?: ManaTemplateOptions);
    /**
     * @readonly
     * @type {Record<string, *>}
     */
    readonly data: Record<string, any>;
    /**
     * @readonly
     * @type {string?}
     */
    readonly name: string | null;
    /**
     * @readonly
     * @type {string}
     */
    readonly source: string;
    /**
     * @private
     * @readonly
     * @type {ManaEngine}
     */
    private readonly _engine;
    /**
     * @private
     * @readonly
     * @type {URL | undefined}
     */
    private readonly _url;
    /**
     * @private
     * @type {ManaView | undefined}
     */
    private _view;
    /**
     * @readonly
     * @type {string}
     */
    readonly get path(): string;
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
     * @param {Record<string, *>} state
     * @returns {Record<string, *>}
     */
    inject(state: Record<string, any>): Record<string, any>;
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
     * @param {number} [start = 0]
     * @param {ManaTokenizerOptions} [options]
     */
    tokenize(start?: number, options?: ManaTokenizerOptions): ManaToken[];
    /**
     * @param {number} index
     * @param {ManaTokenizerOptions} [options = {}]
     * @returns {ManaToken?}
     */
    sample(index: number, options?: ManaTokenizerOptions): ManaToken | null;
    /**
     * @param {number} index
     * @param {ManaTokenizerOptions} [options = {}]
     * @returns {ManaToken?}
     */
    _escavate(index: number, options?: ManaTokenizerOptions): ManaToken | null;
}
import type { ManaToken } from '#~';
import type { ManaAssembly } from '#~';
import type { ManaRenderFunction } from '#~';
import type { ManaPosition } from '#~';
import { ManaView } from '#mana';
import type { ManaTokenizerOptions } from '#~';
import type { ManaEngine } from '#mana';
import type { ManaTemplateOptions } from '#~';
//# sourceMappingURL=ManaTemplate.d.ts.map