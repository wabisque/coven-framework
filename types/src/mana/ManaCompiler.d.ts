export default class ManaCompiler {
    /**
     * @readonly
     * @type {CreateContextOptions}
     */
    static readonly CONTEXT_OPTIONS: CreateContextOptions;
    /**
     *
     * @param {ManaTemplate} template
     * @param {ManaAssembly} assembly
     * @param {Record<string, *>} data
     */
    constructor(template: ManaTemplate, assembly: ManaAssembly, data: Record<string, any>);
    /**
     * @private
     * @readonly
     * @type {ManaAssembly}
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
     * @type {ManaRenderFunction | undefined}
     */
    private _function;
    /**
     * @private
     * @readonly
     * @type {ManaTemplate}
     */
    private readonly _template;
    _done: boolean;
    compile(): ManaRenderFunction;
    /**
     * @private
     * @param {ErrorTraceEntry} entry
     * @returns {(ManaSourceMap | false)?}
     */
    private _fetchMap;
    /**
     * @private
     * @param {Error} error
     * @returns {Error}
     */
    private _transform;
}
import type { ManaRenderFunction } from '#~';
import type { CreateContextOptions } from 'node:vm';
import type { ManaTemplate } from '#mana';
import type { ManaAssembly } from '#~';
//# sourceMappingURL=ManaCompiler.d.ts.map