/**
 * @import { ManaPlainToken } from '#~';
 * @import { ManaEngine } from '#mana';
 */

import { ManaDirective } from '#mana';

export default class ManaEscapeDirective extends ManaDirective {
  /**
   * @param {string} [tab = '']
   * @param {number} [priority]
   */
  constructor(tab = '', priority = undefined) {
    super(`@${tab}`, undefined, priority);
  }

  /**
   * @override
   * @param {ManaEngine} engine 
   * @param {string} source 
   * @param {number} index
   * @returns {ManaPlainToken?}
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
      tab: this.tab,
      priority: this.priority,
    };
  }

  /**
   * @override
   * @param {string} source
   * @param {number} index
   * @returns {boolean}
   */
  test(source, index) {
    return this.tab == source.slice(index, index + this.tab.length);
  }
}