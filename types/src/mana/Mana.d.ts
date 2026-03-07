export default class Mana {
    /**
     * @param {ManaManager} manager
     */
    constructor(manager: ManaManager);
    /**
     * @private
     * @readonly
     * @type {Record<string, *>}
     */
    private readonly _dependencies;
    /**
     * @private
     * @readonly
     * @type
     */
    private readonly _directives;
    manager: ManaManager;
    /**
     * @param {ManaParsingToken[]} tokens
     * @returns {ManaAssembly}
     */
    assemble(tokens: ManaParsingToken[]): ManaAssembly;
    /**
     * @param {ManaAssembly} assembly
     * @param {Record<*, *>} [data = {}]
     * @returns {ManaRenderer}
     */
    compile(assembly: ManaAssembly, data?: Record<any, any>): ManaRenderer;
    /**
     * @param {string} template
     * @param {Record<*, *>} [data = {}]
     * @returns {Promise<string>}
     */
    render(template: string, data?: Record<any, any>): Promise<string>;
    /**
     * @param {string} template
     * @return {ManaParsingToken[]}
     */
    tokenize(template: string): ManaParsingToken[];
}
import type ManaManager from './ManaManager.js';
import type { ManaParsingToken } from '#~/index.js';
import type { ManaAssembly } from '#~/index.js';
import type { ManaRenderer } from '#~/index.js';
//# sourceMappingURL=Mana.d.ts.map