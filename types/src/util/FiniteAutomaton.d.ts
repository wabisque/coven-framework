/**
 * @import { FiniteAutomatonTransition } from '#~';
 */
/**
 * @template {Object} [TContext = *]
 * @template {*} [TInput = *]
 * @template {Record<string, FiniteAutomatonTransition<TContext, TInput>>} [TTransitions = Record<string, FiniteAutomatonTransition<TContext, TInput>>]
 */
export default class FiniteAutomaton<TContext extends Object = any, TInput extends unknown = any, TTransitions extends Record<string, FiniteAutomatonTransition<TContext, TInput>> = Record<string, FiniteAutomatonTransition<TContext, TInput>>> {
    /**
     * @param {TContext} context
     * @param {TTransitions} transitions
     * @param {keyof TTransitions extends string ? keyof TTransitions : never} state
     * @param {[exit: string, ...others: string[]]} exits
     */
    constructor(context: TContext, transitions: TTransitions, state: keyof TTransitions extends string ? keyof TTransitions : never, exits: [exit: string, ...others: string[]]);
    /**
     * @private
     * @type {TContext}
     */
    private _context;
    /**
     * @private
     * @type {boolean}
     */
    private _done;
    /**
     * @private
     * @readonly
     * @type {string[]}
     */
    private readonly _exits;
    /**
     * @private
     * @type {string?}
     */
    private _previousState;
    /**
     * @private
     * @type {string}
     */
    private _state;
    /**
     * @private
     * @readonly
     * @constant
     * @type {TTransitions}
     */
    private readonly _transitions;
    /**
     * @readonly
     * @type {TContext}
     */
    readonly get context(): TContext;
    /**
     * @readonly
     * @type {boolean}
     */
    readonly get done(): boolean;
    /**
     * @param {TContext} context
     * @param {keyof TTransitions extends string ? keyof TTransitions : never} [state]
     * @returns {void}
     */
    reset(context: TContext, state?: keyof TTransitions extends string ? keyof TTransitions : never): void;
    /**
     * @param {Iterable<TInput> | TInput[]} sequence
     * @returns {boolean}
     */
    run(sequence: Iterable<TInput> | TInput[]): boolean;
    /**
     * @param {TInput} [input]
     * @returns {boolean}
     */
    next(input?: TInput): boolean;
}
import type { FiniteAutomatonTransition } from '#~';
//# sourceMappingURL=FiniteAutomaton.d.ts.map