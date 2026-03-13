export default class ManaCompiler {
    /**
     * @readonly
     * @type {Readonly<CreateContextOptions>}
     */
    static readonly CONTEXT_OPTIONS: Readonly<CreateContextOptions>;
    /**
     *
     * @param {ManaEngine} engine
     * @param {ManaAssembly} assembly
     * @param {Record<string, *>} data
     */
    constructor(engine: ManaEngine, assembly: ManaAssembly, data: Record<string, any>);
    /**
     * @private
     * @readonly
     * @type {Readonly<ManaAssembly>}
     */
    private readonly _assembly;
    /**
     * @private
     * @readonly
     * @type {Record<string, *>}
     */
    private readonly _data;
    /**
     * @private
     * @readonly
     * @type {ManaEngine}
     */
    private readonly _engine;
    /**
     * @private
     * @type {Error | undefined}
     */
    private _error;
    /**
     * @private
     * @type {ManaRenderFunction | undefined}
     */
    private _func;
    /**
     * @private
     * @type {string | undefined}
     */
    private _render;
    _done: boolean;
    compile(): ManaRenderFunction;
}
import type { ManaRenderFunction } from '#~';
import type { CreateContextOptions } from 'node:vm';
import type { ManaEngine } from '#mana';
import type { ManaAssembly } from '#~';
//# sourceMappingURL=ManaCompiler.d.ts.map