/**
 * @import { MiddlewareAssignable, RouteGroup } from '#~/index.js';
 */

import { trimHttpPath } from '#util/helpers.js';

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
    return this._stack.reduce(
      (acc, group) => {
        if(!!group.middleware)
          acc.push(...group.middleware);
        
        return acc;
      },
      /** @type {MiddlewareAssignable[]} */ ([]),
    );
  }

  /**
   * @readonly
   * @type {string}
   */
  get name() {
    return this._stack.reduce((acc, group) => acc + (group.name ?? ''), '');
  }

  /**
   * @readonly
   * @type {string}
   */
  get prefix() {
    return this._stack.reduce((acc, group) => acc + (typeof group.prefix == 'string' ? trimHttpPath(group.prefix) : ''), '');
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
