/**
 * @import { ManaDirectiveOptions } from '#~';
 */

import { ManaBlockDirective } from '#mana';

export default class ManaSwitchBlockDirective extends ManaBlockDirective {
  /**
   * @param {ManaDirectiveOptions} [options = {}] 
   */
  constructor(options = {}) {
    let { priority } = options;

    super('switch', {
      priority,
      mode: 'embed',
      directives: [
        new ManaBlockDirective('case', { priority: -1, format: '{h}{p}{c}' }),
        new ManaBlockDirective('default', { priority: -1, format: '{h}{c}' }),
      ],
    });
  }
}
