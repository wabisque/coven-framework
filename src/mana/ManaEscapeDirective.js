/**
 * @import { ManaPlainToken } from '#~';
 * @import { ManaTemplate } from '#mana';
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
   * @param {ManaTemplate} template
   * @param {number} start
   * @returns {ManaPlainToken?}
   */
  engage(template, start) {
    if (!this.test(template, start))
      return null;

    const token = template.sample(start + 1);

    if (!token)
      return null;

    return {
      type: 'ESCAPE',
      start: template.position(start),
      end: template.position(start + this.tab.length + token.source.length - 1),
      source: this.tab + token.source,
      value: token.source,
      tab: this.tab,
      priority: this.priority,
    };
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {number} start
   * @returns {boolean}
   */
  test(template, start) {
    return this.tab == template.source.slice(start, start + this.tab.length);
  }
}
