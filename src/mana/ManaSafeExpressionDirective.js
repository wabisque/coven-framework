/**
 * @import { ManaDirectiveOptions } from '#~';
 */

import { ManaExpressionDirective } from '#mana';
import { encodeHtmlEntities } from '#util';

export default class ManaSafeExpressionDirective extends ManaExpressionDirective {
  /**
   * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}] 
   */
  constructor(options = {}) {
    let { priority } = options;

    super('{{', '}}', { priority, sanitizer: encodeHtmlEntities });
  }
}
