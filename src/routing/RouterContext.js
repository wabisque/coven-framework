/**
 * @import { MiddlewareAssignable, RouteGroup } from '#~';
 */

import { trimHttpPath } from "#util";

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
    return this._stack.reduce((carry, group) => {
      if (group.middleware) carry.push(...group.middleware);

      return carry;
    }, /** @type {MiddlewareAssignable[]} */ ([]));
  }

  /**
   * @readonly
   * @type {string}
   */
  get name() {
    return this._stack.reduce((carry, group) => carry + (group.name ?? ""), "");
  }

  /**
   * @readonly
   * @type {string}
   */
  get prefix() {
    return this._stack.reduce(
      (acc, group) =>
        acc +
        (typeof group.prefix == "string" ? trimHttpPath(group.prefix) : ""),
      "",
    );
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
