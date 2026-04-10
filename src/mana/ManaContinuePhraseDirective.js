/**
 * @import { ManaDirectiveOptions } from '#~';
 */

import { ManaPhraseDirective } from '#mana';

export default class ManaContinuePhraseDirective extends ManaPhraseDirective {
  /**
   * 
   * @param {ManaDirectiveOptions} [options = {}]
   */
  constructor(options = {}) {
    let { priority } = options;

    super('continue', { priority });
  }
}
