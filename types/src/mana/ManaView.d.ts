/**
 * @import { ManaAssembly, ManaEngine, ManaRenderFunction, ManaToken } from '#~';
 */
export default class ManaView {
    /**
     * @overload
     * @param {ManaEngine} engine
     * @param {string} path
     * @param {Record<string, *>} data
     * @returns {ManaView}
     *
     * @overload
     * @param {ManaEngine} engine
     * @param {string} template
     * @param {Record<string, *>} data
     * @param {true} raw
     * @returns {ManaView}
     *
     * @param {ManaEngine} engine
     * @param {string} source
     * @param {Record<string, *>} data
     * @param {boolean} [raw = false]
     */
    constructor(engine: ManaEngine, path: string, data: Record<string, any>);
    /**
     * @overload
     * @param {ManaEngine} engine
     * @param {string} path
     * @param {Record<string, *>} data
     * @returns {ManaView}
     *
     * @overload
     * @param {ManaEngine} engine
     * @param {string} template
     * @param {Record<string, *>} data
     * @param {true} raw
     * @returns {ManaView}
     *
     * @param {ManaEngine} engine
     * @param {string} source
     * @param {Record<string, *>} data
     * @param {boolean} [raw = false]
     */
    constructor(engine: ManaEngine, template: string, data: Record<string, any>, raw: true);
    /**
     * @readonly
     * @type {Readonly<ManaAssembly>}
     */
    readonly assembly: Readonly<ManaAssembly>;
    /**
     * @readonly
     * @type {Readonly<Record<string, *>>}
     */
    readonly data: Readonly<Record<string, any>>;
    /**
     * @readonly
     * @type {ManaRenderFunction}
     */
    readonly function: ManaRenderFunction;
    /**
     * @readonly
     * @type {string?}
     */
    readonly path: string | null;
    /**
     * @readonly
     * @type {string}
     */
    readonly template: string;
    /**
     * @readonly
     * @type {readonly ManaToken[]}
     */
    readonly tokens: readonly ManaToken[];
    /**
     * @private
     * @readonly
     * @type {ManaEngine}
     */
    private readonly _engine;
    /**
     * @private
     * @type {string | undefined}
     */
    private _html;
    /**
     * @readonly
     * @type {string}
     */
    readonly get html(): string;
    /**
     * @returns {Promise<void>}
     */
    init(): Promise<void>;
}
import type { ManaAssembly } from '#~';
import type { ManaRenderFunction } from '#~';
import type { ManaToken } from '#~';
import type { ManaEngine } from '#~';
//# sourceMappingURL=ManaView.d.ts.map