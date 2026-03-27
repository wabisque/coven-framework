export default class ManaRuntimeError extends SyntaxError {
    /**
     * @param {ManaTemplate} template
     * @param {ManaAssembly} assembly
     * @param {Error} cause
     * @param {ErrorOptions} [options]
     */
    constructor(template: ManaTemplate, assembly: ManaAssembly, cause: Error, options?: ErrorOptions);
    /**
     * @readonly
     * @type {string}
     */
    readonly get name(): string;
    stack: string;
    /**
     * @private
     * @param {ErrorTraceEntry} entry
     * @param {ManaTemplate} template
     * @param {ManaAssembly} assembly
     * @returns {(ManaSourceMap | false)?}
     */
    private _map;
}
import type { ManaTemplate } from '#mana';
import type { ManaAssembly } from '#~';
//# sourceMappingURL=ManaRuntimeError.d.ts.map