export default class SarkicAssembler {
    /**
     * @param {string} signature
     */
    constructor(signature: string);
    /**
     * @private
     * @type {SarkicAssembly}
     */
    private _assembly;
    /**
     * @private
     * @type {boolean}
     */
    private _done;
    /**
     * @private
     * @readonly
     * @type {SarkicTokenizer}
     */
    private readonly _tokenizer;
    /**
     * @returns {SarkicAssembly}
     */
    assemble(): SarkicAssembly;
}
import type { SarkicAssembly } from '#~';
//# sourceMappingURL=SarkicAssembler.d.ts.map