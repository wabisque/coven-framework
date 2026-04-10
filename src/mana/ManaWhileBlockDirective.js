/**
 * @import { ManaDirectiveOptions } from '#~';
 */

import { ManaBlockDirective } from '#mana';

export default class ManaWhileBlockDirective extends ManaBlockDirective {
  /**
   * @param {ManaDirectiveOptions} [options = {}] 
   */
  constructor(options = {}) {
    let { priority } = options;

    super('while', { priority, format: '{l}{h}{p}', ignore: ['APPEND', 'EXTEND', 'PREPEND', 'SECTION', 'STACK', 'YIELD'] });
  }
}
