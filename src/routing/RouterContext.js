/**
 * @import { MiddlewareAssignable, RouteGroup } from '#~';
 */

import { trimHttpPath } from '#util';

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
    let result = /** @type {MiddlewareAssignable[]} */([]);

    for (const group of this._stack) {
      if (group.middleware)
        result.push(...group.middleware);
    }

    return result;
  }

  /**
   * @readonly
   * @type {string}
   */
  get name() {
    let result = '';

    for (const group of this._stack)
      result += group.name ?? '';

    return result;
  }

  /**
   * @readonly
   * @type {string}
   */
  get prefix() {
    let result = '';

    for (const group of this._stack)
      result += group.prefix != null ? trimHttpPath(group.prefix) : '';

    return result;
  }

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
