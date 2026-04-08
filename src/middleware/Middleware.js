/**
 * @import { PipelineAdvance } from '#~';
 * @import { Request } from '#request';
 * @import { Response } from '#response';
 */

/**
 * @abstract
 */
export default class Middleware {
  /**
   * @abstract
   */
  constructor() {
    if (new.target == Middleware)
      throw new TypeError('Cannot construct Middleware() directly.');
  }

  /**
   * @abstract
   * @param {Request} _
   * @param {PipelineAdvance<Response>} __
   * @returns {Promise<Response>}
   */
  async handle(_, __) {
    throw new TypeError(`${this.constructor.name}() must implement the handle() method.`);
  }
}
