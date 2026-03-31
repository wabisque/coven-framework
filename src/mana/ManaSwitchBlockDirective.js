/**
 * @import { ManaDirectiveOptions } from '#~';
 */

import { ManaBlockDirective } from '#mana';

export default class ManaSwitchBlockDirective extends ManaBlockDirective {
  /**
   * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}] 
   */
  constructor(options = {}) {
    let { priority } = options;

    super('switch', {
      priority,
      embedded: true,
      directives: [
        new ManaBlockDirective('case', { priority: -1, format: '{h}{p^}{c}' }),
        new ManaBlockDirective('default', { priority: -1, format: '{h}{c}' }),
      ],
    });
  }
}
