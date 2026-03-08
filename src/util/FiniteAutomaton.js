/**
 * @import { FiniteAutomatonTransition } from '#~';
 */

import { clone } from '#util';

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
   * @type {string?}
   */
  _previousState;
  /**
   * @private
   * @readonly
   * @type {Iterable<TInput>}
   */
  _sequence;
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
   * @param {Iterable<TInput>} sequence
   * @param {TContext} context
   * @param {TTransitions} transitions
   * @param {keyof TTransitions extends string ? keyof TTransitions : never} state
   * @param {string[]} [exits = []]
   */
  constructor(sequence, context, transitions, state, exits = []) {
    this._sequence = sequence;
    this._initialContext = clone(context);
    this._transitions = transitions;
    this._initialState = state;
    this._exits = exits;

    this._context = clone(this._initialContext);
    this._state = this._initialState;
    this._previousState = null;
    this._done = false;
  }

  /**
   * @returns {void}
   */
  reset() {
    this._context = clone(this._initialContext);
    this._state = this._initialState;
    this._previousState = null;
    this._done = false;
  }

  /**
   * @returns {TContext}
   */
  run() {
    if (this._done)
      return this._context;

    for (const input of this._sequence) {
      if (this._exits.includes(this._state)) {
        this._done = true;
        break;
      }

      this._next(input);
    }

    if (!this._done)
      this._next(), this._done = true;

    return this._context;
  }

  /**
   * @private
   * @param {TInput} [input]
   * @returns {void}
   */
  _next(input) {
    const state = this._transitions[this._state]?.(this._context, input, this._previousState);

    this._previousState = this._state;
    this._state = state ?? this._state;
  }
}
