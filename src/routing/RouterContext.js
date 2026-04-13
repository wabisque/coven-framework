/**
 * @import { MiddlewareAssignable, RouteGroup } from '#~';
 */

export default class RouterContext {
  /**
   * @private
   * @readonly
   * @type {RouteGroup[]}
   */
  _stack;

  constructor() {
    this._stack = [];
  }

  /**
   * @readonly
   * @type {MiddlewareAssignable[]}
   */
  get middleware() {
    return this._stack.flatMap(group => group.middleware);
  }

  /**
   * @readonly
   * @type {string}
   */
  get name() {
    return this._stack.map(group => group.name).join('');
  }

  /**
   * @readonly
   * @type {string}
   */
  get prefix() {
    return this._stack.map(group => group.prefix).join('/');
  }

  /**
   * @readonly
   * @returns {number}
   */
  get priority() {
    return this._stack.at(-1)?.priority ?? 0;
  }

  /**
   * @returns {void}
   */
  pop() {
    this._stack.pop();
  }

  /**
   * @param {RouteGroup} group
   * @returns {void}
   */
  push(group) {
    this._stack.push(group);
  }
}
