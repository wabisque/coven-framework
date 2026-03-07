/**
 * @import { ManaParsingToken } from '#~';
 * @import ManaEngine from '#mana/ManaEngine.js';
 */

import ManaDirective from '#mana/ManaDirective.js';

export default class ManaEscapeDirective extends ManaDirective {
  /**
   * @param {string} [tab = '']
   * @param {number} [level]
   */
  constructor(tab = '', level = undefined) {
    super(`@${tab}`, undefined, level);
  }

  /**
   * @override
   * @param {ManaEngine} engine 
   * @param {string} source 
   * @param {number} index
   * @returns {ManaParsingToken?}
   */
  engage(engine, source, index) {
    if (!this.test(source, index))
      return null;

    const token = engine.try(source, index + 1);

    if (!token)
      return null;

    return {
      type: 'ESCAPE',
      source: this.tab + token.source,
      value: token.source,
    };
  }
}

new ManaEscapeDirective
