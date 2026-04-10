/**
 * @import { ManaDirectiveOptions } from '#~';
 */

import { ManaExpressionDirective } from '#mana';

export default class ManaCommentExpressionDirective extends ManaExpressionDirective {
  /**
   * @param {ManaDirectiveOptions} [options = {}] 
   */
  constructor(options = {}) {
    let { priority } = options;

    super('{{--', '--}}', { priority, mute: true });
  }
}
