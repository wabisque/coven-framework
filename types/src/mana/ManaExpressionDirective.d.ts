export default class ManaExpressionDirective extends ManaDirective {
    /**
     * @readonly
     * @constant
     */
    static readonly TRANSITIONS: {
        /** @type {FiniteAutomatonTransition<ManaExpressionContext, string>} */
        EXPRESSION: FiniteAutomatonTransition<ManaExpressionContext, string>;
        /** @type {FiniteAutomatonTransition<ManaExpressionContext, string>} */
        ESCAPE: FiniteAutomatonTransition<ManaExpressionContext, string>;
        /** @type {FiniteAutomatonTransition<ManaExpressionContext, string>} */
        INTERPOLATION: FiniteAutomatonTransition<ManaExpressionContext, string>;
        /** @type {FiniteAutomatonTransition<ManaExpressionContext, string>} */
        CAP: FiniteAutomatonTransition<ManaExpressionContext, string>;
    };
    /**
     * @private
     * @param {string} tab
     * @param {string} cap
     * @returns {ManaExpressionContext}
     */
    private static _createContext;
    /**
     * @param {`{${string}`} tab
     * @param {`${string}}`} cap
     * @param {number} [priority]
     * @param {(value: *) => string | Promise<string>} [sanitizer]
     * @param {boolean} [mute = false]
     */
    constructor(tab: `{${string}`, cap: `${string}}`, priority?: number, sanitizer?: (value: any) => string | Promise<string>, mute?: boolean);
    /**
     * @private
     * @readonly
     * @type {boolean}
     */
    private readonly _mute;
    /**
     * @private
     * @readonly
     * @type {((value: *) => string | Promise<string>) | undefined}
     */
    private readonly _sanitizer;
    /**
     * @override
     * @param {ManaEngine} engine
     * @param {string} source
     * @param {number} index
     * @returns {ManaExpressionToken?}
     */
    override engage(engine: ManaEngine, source: string, index: number): ManaExpressionToken | null;
}
import { ManaDirective } from '#mana';
import type { ManaEngine } from '#mana';
import type { ManaExpressionToken } from '#~';
import type { ManaExpressionContext } from '#~';
import type { FiniteAutomatonTransition } from '#~';
//# sourceMappingURL=ManaExpressionDirective.d.ts.map