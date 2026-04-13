/**
 * @import { FiniteAutomatonTransition } from '#~';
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
   * @constant
   * @type {TTransitions}
   */
  _transitions;

  /**
   * @readonly
   * @type {TContext}
   */
  get context() {
    return this._context;
  }

  /**
   * @readonly
   * @type {boolean}
   */
  get done() {
    return this._done;
  }

  /**
   * @param {TContext} context
   * @param {TTransitions} transitions
   * @param {keyof TTransitions extends string ? keyof TTransitions : never} state
   * @param {string[]} exits
   */
  constructor(context, transitions, state, exits) {
    if (!exits.length)
      throw new TypeError(`FiniteAutomaton() requires at least one exit.`)

    this._context = context;
    this._transitions = transitions;
    this._state = state;
    this._exits = exits;

    this._previousState = null;
    this._done = false;
  }

  /**
   * @param {TContext} context
   * @param {keyof TTransitions extends string ? keyof TTransitions : never} [state]
   * @returns {void}
   */
  reset(context, state) {
    this._context = context;
    this._state = /** @type {string} */ (state);
    this._previousState = null;
    this._done = false;
  }

  /**
   * @param {Iterable<TInput> | TInput[]} sequence
   * @returns {boolean}
   */
  run(sequence) {
    for (const input of sequence) {
      if (this.next(input))
        return true;
    }

    return this._done || this.next();
  }

  /**
   * @param {TInput} [input]
   * @returns {boolean}
   */
  next(input = undefined) {
    if (this._done)
      return this._done;

    const state = this._transitions[this._state]?.(this._context, input, this._previousState);

    this._previousState = this._state;
    this._state = state ?? this._state;

    return (this._done = this._exits.includes(this._state));
  }
}
