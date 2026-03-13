export default class ManaBlockDirective extends ManaDirective {
    /**
     * @readonly
     * @constant
     */
    static readonly TRANSITIONS: {
        /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
        TAB: FiniteAutomatonTransition<ManaBlockContext, string>;
        /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
        TAB_END: FiniteAutomatonTransition<ManaBlockContext, string>;
        /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
        LABEL_START: FiniteAutomatonTransition<ManaBlockContext, string>;
        /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
        LABEL: FiniteAutomatonTransition<ManaBlockContext, string>;
        /** @type {FiniteAutomatonTransition<ManaBlockContext, string>} */
        LABEL_END: FiniteAutomatonTransition<ManaBlockContext, string>;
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
     * @param {boolean} embedded
     * @param {RegExp} breakpoint
     * @param {string} input
     * @param {[directive: ManaBlockDirective, ...others: ManaBlockDirective[]]} [directives]
     * @param {[directive: ManaBlockDirective, ...others: ManaBlockDirective[]]} [scope]
     * @returns {ManaBlockContext}
     */
    private static _createContext;
    /**
     * @param {string} tab
     * @param {number} [priority]
     * @param {boolean} [parameterized = false]
     * @param {boolean} [embedded = false]
     * @param {boolean} [labelled = false]
     * @param {ManaGenerator} [head = params => `${tab} ${params} {`]
     * @param {ManaGenerator} [tail = () => '}']
     * @param {[directive: ManaBlockDirective, ...others: ManaBlockDirective[]]} [directives]
     */
    constructor(tab: string, priority?: number, parameterized?: boolean, embedded?: boolean, labelled?: boolean, head?: ManaGenerator, tail?: ManaGenerator, directives?: [directive: ManaBlockDirective, ...others: ManaBlockDirective[]]);
    /**
     * @private
     * @readonly
     * @type {RegExp}
     */
    private readonly _capRegexp;
    /**
     * @private
     * @readonly
     * @type {[ManaBlockDirective, ...ManaBlockDirective[]] | undefined}
     */
    private readonly _directives;
    /**
     * @private
     * @readonly
     * @type {boolean}
     */
    private readonly _embedded;
    /**
     * @private
     * @readonly
     * @type {ManaGenerator}
     */
    private readonly _head;
    /**
     * @private
     * @readonly
     * @type {boolean}
     */
    private readonly _labelled;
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
     * @type {ManaGenerator}
     */
    private readonly _tail;
    /**
     * @override
     * @param {ManaEngine} engine
     * @param {string} source
     * @param {number} index
     * @param {RegExp?} [breakpoint = null]
     * @param {[directive: ManaBlockDirective, ...others: ManaBlockDirective[]]} [scope]
     * @returns {ManaBlockToken?}
     */
    override engage(engine: ManaEngine, source: string, index: number, breakpoint?: RegExp | null, scope?: [directive: ManaBlockDirective, ...others: ManaBlockDirective[]]): ManaBlockToken | null;
}
import { ManaDirective } from '#mana';
import type { ManaEngine } from '#mana';
import type { ManaBlockToken } from '#~';
import type { ManaBlockContext } from '#~';
import type { FiniteAutomatonTransition } from '#~';
import type { ManaGenerator } from '#~';
//# sourceMappingURL=ManaBlockDirective.d.ts.map