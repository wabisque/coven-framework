export default class ManaAssembler {
    /**
     * @param {ManaEngine} engine
     * @param {string} template
     */
    constructor(engine: ManaEngine, template: string);
    /**
     * @private
     * @readonly
     * @type {ManaAssembly}
     */
    private readonly _assembly;
    /**
     * @private
     * @type {boolean}
     */
    private _done;
    /**
     * @private
     * @readonly
     * @type {ManaTokenizer}
     */
    private readonly _tokenizer;
    /**
     *
     * @returns {ManaAssembly}
     */
    assemble(): ManaAssembly;
}
import type { ManaAssembly } from '#~';
import type ManaEngine from '#mana/ManaEngine.js';
//# sourceMappingURL=ManaAssembler.d.ts.map