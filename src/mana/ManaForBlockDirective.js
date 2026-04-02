/**
 * @import { ManaDirectiveOptions } from '#~';
 */

import { ManaBlockDirective } from '#mana';

export default class ManaForBlockDirective extends ManaBlockDirective {
  /**
   * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}] 
   */
  constructor(options = {}) {
    let { priority } = options;

    super('for', { priority, format: '{l}{h}{p}', ignore: ['APPEND', 'EXTEND', 'PREPEND', 'SECTION', 'STACK', 'YIELD'] });
  }
}
