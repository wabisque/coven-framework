/**
 * @import { ManaAssembly, ManaRenderFunction, ManaTemplate, ManaToken } from '#~';
 */
export default class ManaView {
    /**
     * @param {ManaTemplate} template
     */
    constructor(template: ManaTemplate);
    /**
     * @readonly
     * @type {ManaAssembly}
     */
    readonly assembly: ManaAssembly;
    /**
     * @readonly
     * @type {ManaRenderFunction}
     */
    readonly function: ManaRenderFunction;
    /**
     * @readonly
     * @type {string}
     */
    readonly output: string;
    /**
     * @readonly
     * @type {ManaTemplate}
     */
    readonly template: ManaTemplate;
    /**
     * @readonly
     * @type {ManaToken[]}
     */
    readonly tokens: ManaToken[];
    /**
     * @returns {string}
     */
    toString(): string;
}
import type { ManaAssembly } from '#~';
import type { ManaRenderFunction } from '#~';
import type { ManaTemplate } from '#~';
import type { ManaToken } from '#~';
//# sourceMappingURL=ManaView.d.ts.map