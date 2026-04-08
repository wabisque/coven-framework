export default class ManaCompiler {
    /**
     * @private
     * @constant
     */
    private static _HELPERS;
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
     */
    constructor(template: ManaTemplate, assembly: ManaAssembly);
    /**
     * @private
     * @readonly
     * @type {ManaAssembly}
     */
    private readonly _assembly;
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
    /**
     * @returns {ManaRenderFunction}
     */
    compile(): ManaRenderFunction;
}
import type { ManaRenderFunction } from '#~';
import type { ManaTemplate } from '#mana';
import type { ManaAssembly } from '#~';
//# sourceMappingURL=ManaCompiler.d.ts.map