/**
 * @import { ManaDirectiveOptions } from '#~';
 */

import { ManaPhraseDirective } from '#mana';

export default class ManaContinuePhraseDirective extends ManaPhraseDirective {
  /**
   * 
   * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}]
   */
  constructor(options = {}) {
    let { priority } = options;

    super('continue', { priority });
  }
}
