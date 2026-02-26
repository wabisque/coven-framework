/**
 * @import { FiniteAutomatonTransition } from '#~/index.js';
 */
/**
 * @template {Object} [TContext = *]
 * @template {*} [TInput = *]
 * @template {Record<string, FiniteAutomatonTransition<TContext, TInput>>} [TTransitions = Record<string, FiniteAutomatonTransition<TContext, TInput>>]
 */
export default class FiniteAutomaton<TContext extends Object = any, TInput extends unknown = any, TTransitions extends Record<string, FiniteAutomatonTransition<TContext, TInput>> = Record<string, FiniteAutomatonTransition<TContext, TInput>>> {
    /**
     * @param {Iterable<TInput>} input
     * @param {TContext} context
     * @param {TTransitions} transitions
     * @param {keyof TTransitions extends string ? keyof TTransitions : never} state
     */
    constructor(input: Iterable<TInput>, context: TContext, transitions: TTransitions, state: keyof TTransitions extends string ? keyof TTransitions : never);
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
     * @type {TContext}
     */
    private _initialContext;
    /**
     * @private
     * @type {string}
     */
    private _initialState;
    /**
     * @private
     * @type {Iterable<TInput>}
     */
    private _input;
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
     * @type {TTransitions}
     */
    private _transitions;
    /**
     * @returns {void}
     */
    reset(): void;
    /**
     * @returns {TContext}
     */
    run(): TContext;
}
import type { FiniteAutomatonTransition } from '#~/index.js';
//# sourceMappingURL=FiniteAutomaton.d.ts.map