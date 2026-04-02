/**
 * @import { ManaDirectiveOptions } from '#~';
 */

import { ManaBlockDirective } from '#mana';

export default class ManaDowhileBlockDirective extends ManaBlockDirective {
  /**
   * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}] 
   */
  constructor(options = {}) {
    let { priority } = options;

    super('dowhile', { priority, format: '{l}{h:do}|{t:while}{p}', ignore: ['APPEND', 'EXTEND', 'PREPEND', 'SECTION', 'STACK', 'YIELD'] });
  }
}
