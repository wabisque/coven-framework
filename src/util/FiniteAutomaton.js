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
   * @readonly
   * @type {string[]}
   */
  _exits;
  /**
   * @private
   * @readonly
   * @type {TContext}
   */
  _initialContext;
  /**
   * @private
   * @readonly
   * @type {string}
   */
  _initialState;
  /**
   * @private
   * @readonly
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
   * @readonly
   * @type {TTransitions}
   */
  _transitions;

  /**
   * @param {Iterable<TInput>} input
   * @param {TContext} context
   * @param {TTransitions} transitions
   * @param {keyof TTransitions extends string ? keyof TTransitions : never} state
   * @param {string[]} [exits = []]
   */
  constructor(input, context, transitions, state, exits = []) {
    this._input = input;
    this._initialContext = context;
    this._transitions = transitions;
    this._initialState = state;
    this._exits = exits;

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
      if (this._exits.includes(this._state))
        break;

      const state = this._transitions[this._state]?.(this._context, input, this._previousState);

      this._previousState = this._state;
      this._state = state ?? this._state;
    }

    this._done = true;

    return structuredClone(this._context);
  }
}
