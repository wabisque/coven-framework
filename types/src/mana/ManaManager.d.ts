/**
 * @import ManaDirective from './ManaDirective.js';
 * @import ManaCompiler from './ManaCompiler.js';
 * @import { ManaParsingToken } from '#~/index.js';
 */
export default class ManaManager {
    /**
     * @readonly
     * @type {number}
     */
    readonly timeout: number;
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
     * @readonly
     * @type {Record<string, *>}
     */
    readonly get dependencies(): Record<string, any>;
    /**
     * @param {[directive: ManaDirective, ...others: ManaDirective[]]} directives
     */
    extend(directive: ManaDirective, ...others: ManaDirective[]): void;
    /**
     * @param {Record<string, *> & { [K: string]: *}} dependencies
     * @returns {void}
     */
    provide(dependencies: Record<string, any> & {
        [K: string]: any;
    }): void;
    /**
     * @param {string} source
     * @param {number} index
     * @returns {ManaDirective?}
     */
    test(source: string, index?: number): ManaDirective | null;
    /**
     * @param {ManaCompiler} compiler
     * @param {string} source
     * @param {number} index
     * @returns {ManaParsingToken?}
     */
    try(compiler: ManaCompiler, source: string, index?: number): ManaParsingToken | null;
}
import type ManaDirective from './ManaDirective.js';
import type ManaCompiler from './ManaCompiler.js';
import type { ManaParsingToken } from '#~/index.js';
//# sourceMappingURL=ManaManager.d.ts.map