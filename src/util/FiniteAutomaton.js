/**
 * @import { FiniteAutomatonTransition } from '#~/index.js';
 */

/**
 * @template {Object} [TContext = *]
 * @template {*} [TInput = *]
 * @template {Record<string, FiniteAutomatonTransition<TContext, TInput>>} [TTransitions = Record<string, FiniteAutomatonTransition<TContext, TInput>>]
 */
export default class FiniteAutomaton {
  /**
   * @private
   * @type {TContext}
   */
  _context;
  /**
   * @private
   * @type {boolean}
   */
  _done;
  /**
   * @private
   * @type {TContext}
   */
  _initialContext;
  /**
   * @private
   * @type {string}
   */
  _initialState;
  /**
   * @private
   * @type {Iterable<TInput>}
   */
  _input;
  /**
   * @private
   * @type {string?}
   */
  _previousState;
  /**
   * @private
   * @type {string}
   */
  _state;
  /**
   * @private
   * @type {TTransitions}
   */
  _transitions;

  /**
   * @param {Iterable<TInput>} input
   * @param {TContext} context
   * @param {TTransitions} transitions
   * @param {keyof TTransitions extends string ? keyof TTransitions : never} state 
   */
  constructor(input, context, transitions, state) {
    this._input = input;
    this._initialContext = context;
    this._transitions = transitions;
    this._initialState = state;

    this._context = structuredClone(context);
    this._state = state;

    this._previousState = null;
    this._done = false;
  }

  /**
   * @returns {void}
   */
  reset() {
    this._context = structuredClone(this._initialContext);
    this._state = this._initialState;
    this._previousState = null;
    this._done = false;
  }

  /**
   * @returns {TContext}
   */
  run() {
    if (this._done)
      return structuredClone(this._context);

    for (const input of this._input) {
      const state = this._transitions[this._state]?.(this._context, input, this._previousState);

      this._previousState = this._state;
      this._state = state ?? this._state;
    }

    this._done = true;

    return structuredClone(this._context);
  }
}
