/**
 * @import { ManaDirectiveOptions } from '#~';
 */

import { ManaBlockDirective } from '#mana';

export default class ManaDowhileBlockDirective extends ManaBlockDirective {
  /**
   * @param {ManaDirectiveOptions} [options = {}] 
   */
  constructor(options = {}) {
    let { priority } = options;

    super('dowhile', { priority, format: '{l}{h:do}|{t:while}{p}', ignore: ['APPEND', 'EXTEND', 'PREPEND', 'SECTION', 'STACK', 'YIELD'] });
  }
}
