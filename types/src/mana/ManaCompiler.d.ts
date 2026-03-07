export default class ManaCompiler {
    /**
     * @readonly
     * @type {Readonly<CreateContextOptions>}
     */
    static readonly CONTEXT_OPTIONS: Readonly<CreateContextOptions>;
    /**
     *
     * @param {ManaEngine} engine
     * @param {string} template
     * @param {Record<string, *>} [data = {}]
     */
    constructor(engine: ManaEngine, template: string, data?: Record<string, any>);
    /**
     * @private
     * @readonly
     * @type {ManaAssembler}
     */
    private readonly _assembler;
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
import type ManaEngine from '#mana/ManaEngine.js';
//# sourceMappingURL=ManaCompiler.d.ts.map