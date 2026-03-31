/**
 * @import { ManaDirectiveOptions } from '#~';
 */

import { ManaExpressionDirective } from '#mana';

export default class ManaUnsafeExpressionDirective extends ManaExpressionDirective {
  /**
   * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}] 
   */
  constructor(options = {}) {
    let { priority } = options;

    super('{!!', '!!}', { priority });
  }
}
