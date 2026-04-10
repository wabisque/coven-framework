/**
 * @import { ManaDirectiveOptions } from '#~';
 */

import { ManaPhraseDirective } from '#mana';

export default class ManaBreakPhraseDirective extends ManaPhraseDirective {
  /**
   * 
   * @param {ManaDirectiveOptions} [options = {}]
   */
  constructor(options = {}) {
    let { priority } = options;

    super('break', { priority });
  }
}
