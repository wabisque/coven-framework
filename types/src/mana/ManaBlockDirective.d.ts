export default class ManaBlockDirective extends ManaDirective {
    /**
     * @readonly
     * @constant
     */
    static readonly TRANSITIONS: {
        /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
        PARAMETER_START: FiniteAutomatonTransition<ManaBlockContext, string>;
        /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
        PARAMETER: FiniteAutomatonTransition<ManaBlockContext, string>;
        /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
        ESCAPE: FiniteAutomatonTransition<ManaBlockContext, string>;
        /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
        INTERPOLATION: FiniteAutomatonTransition<ManaBlockContext, string>;
        /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
        BODY: FiniteAutomatonTransition<ManaBlockContext, string>;
    };
    /**
     * @private
     * @param {ManaEngine} engine
     * @param {string} tab
     * @param {string} cap
     * @param {RegExp} regexp
     * @param {string} input
     * @returns {ManaBlockContext}
     */
    private static _createContext;
    /**
     * @param {string} tab
     * @param {boolean} [parameterized = false]
     * @param {number} [priority]
     */
    constructor(tab: string, parameterized?: boolean, priority?: number);
    /**
     * @private
     * @readonly
     * @type {RegExp}
     */
    private readonly _capRegexp;
    /**
     * @private
     * @readonly
     * @type {(params: string?) => string}
     */
    private readonly _head;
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
    private readonly _tabRegexp;
    /**
     * @private
     * @readonly
     * @type {(params: string?) => string}
     */
    private readonly _tail;
    /**
     * @abstract
     * @param {ManaEngine} engine
     * @param {string} source
     * @param {number} index
     * @returns {ManaToken?}
     */
    engage(engine: ManaEngine, source: string, index: number): ManaToken | null;
}
import { ManaDirective } from '#mana';
import type { ManaEngine } from '#mana';
import type { ManaToken } from '#~';
import type { ManaBlockContext } from '#~';
import type { FiniteAutomatonTransition } from '#~';
//# sourceMappingURL=ManaBlockDirective.d.ts.map