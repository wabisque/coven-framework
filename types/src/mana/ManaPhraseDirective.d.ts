export default class ManaPhraseDirective extends ManaDirective {
    /**
     * @readonly
     * @constant
     */
    static readonly TRANSITIONS: {
        /** @type {FiniteAutomatonTransition<ManaPhraseContext, string>} */
        PARAMETER_START: FiniteAutomatonTransition<ManaPhraseContext, string>;
        /** @type {FiniteAutomatonTransition<ManaPhraseContext, string>} */
        PARAMETER: FiniteAutomatonTransition<ManaPhraseContext, string>;
        END: () => void;
    };
    /**
     * @private
     * @param {string} tab
     * @return {ManaPhraseContext}
     */
    private static _createContext;
    /**
     * @param {string} tab
     * @param {number} [priority]
     * @param {boolean} [parameterized = false]
     * @param {(param: string?) => string} [code = params => `${tab}${params ? ` ${params}` : ''}`]
     */
    constructor(tab: string, priority?: number, parameterized?: boolean, code?: (param: string | null) => string);
    /**
     * @private
     * @readonly
     * @type {ManaGenerator}
     */
    private readonly _code;
    /**
     * @private
     * @readonly
     * @type {boolean}
     */
    private readonly _parameterized;
    /**
     * @private
     * @readonly
     * @type {RegExp}
     */
    private readonly _regexp;
    /**
     * @override
     * @param {ManaEngine} engine
     * @param {string} source
     * @param {number} index
     * @returns {ManaPhraseToken?}
     */
    override engage(engine: ManaEngine, source: string, index: number): ManaPhraseToken | null;
}
import { ManaDirective } from "#mana";
import type { ManaEngine } from '#~';
import type { ManaPhraseToken } from '#~';
import type { ManaPhraseContext } from '#~';
import type { FiniteAutomatonTransition } from '#~';
//# sourceMappingURL=ManaPhraseDirective.d.ts.map