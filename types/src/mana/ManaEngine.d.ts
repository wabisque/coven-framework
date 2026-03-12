export default class ManaEngine {
    /**
     * @param {number} maxTimeout
     */
    constructor(maxTimeout?: number);
    /**
     * @readonly
     * @type {number}
     */
    readonly maxTimeout: number;
    /**
     * @private
     * @readonly
     * @type {Record<string, *>}
     */
    private readonly _dependencies;
    /**
     * @private
     * @readonly
     * @type {ManaDirective[]}
     */
    private readonly _directives;
    /**
     * @param {string} template
     * @returns {ManaAssembly}
     */
    assemble(template: string): ManaAssembly;
    /**
     * @param {string} template
     * @param {Record<string, *>} [data]
     * @returns {ManaRenderFunction}
     */
    compile(template: string, data?: Record<string, any>): ManaRenderFunction;
    /**
     * @param {[directive: ManaDirective, ...others: ManaDirective[]]} directives
     */
    extend(directive: ManaDirective, ...others: ManaDirective[]): void;
    /**
     * @param {Record<string, *>} data
     * @returns {Record<string, *>}
     */
    inject(data: Record<string, any>): Record<string, any>;
    /**
     * @param {Record<string, *>} dependencies
     * @returns {void}
     */
    provide(dependencies: Record<string, any>): void;
    /**
     * @param {string} template
     * @param {Record<string, *>} [data]
     * @returns {Promise<string>}
     */
    render(template: string, data?: Record<string, any>): Promise<string>;
    /**
     * @param {string} template
     * @param {RegExp?} [breakpoint]
     * @param {[directive: ManaBlockDirective, ...others: ManaBlockDirective[]]} [scope]
     * @param {boolean} [bail]
     * @return {ManaToken[]}
     */
    tokenize(template: string, breakpoint?: RegExp | null, scope?: [directive: ManaBlockDirective, ...others: ManaBlockDirective[]], bail?: boolean): ManaToken[];
    /**
     * @param {string} source
     * @param {number} index
     * @param {RegExp?} [breakpoint]
     * @param {[directive: ManaBlockDirective, ...others: ManaBlockDirective[]]} [scope]
     * @returns {ManaToken?}
     */
    try(source: string, index: number, breakpoint?: RegExp | null, scope?: [directive: ManaBlockDirective, ...others: ManaBlockDirective[]]): ManaToken | null;
    /**
     * @param {string} source
     * @param {number} index
     * @param {RegExp?} [breakpoint]
     * @param {ManaDirective[]} [scope]
     * @returns {ManaToken?}
     */
    _resolve(source: string, index: number, breakpoint?: RegExp | null, scope?: ManaDirective[]): ManaToken | null;
}
import type { ManaAssembly } from '#~';
import type { ManaRenderFunction } from '#~';
import type { ManaDirective } from '#mana';
import type { ManaBlockDirective } from '#mana';
import type { ManaToken } from '#~';
//# sourceMappingURL=ManaEngine.d.ts.map