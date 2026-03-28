export default class ManaCompiler {
    /**
     * @private
     * @readonly
     * @type {CreateContextOptions}
     */
    private static readonly _CONTEXT_OPTIONS;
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
}
import type { ManaRenderFunction } from '#~';
import type { ManaTemplate } from '#mana';
import type { ManaAssembly } from '#~';
//# sourceMappingURL=ManaCompiler.d.ts.map