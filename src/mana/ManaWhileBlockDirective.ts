import type { ManaDirectiveOptions } from '#~';
import { ManaBlockDirective } from '#mana';

export default class ManaWhileBlockDirective extends ManaBlockDirective {
  constructor(options: ManaDirectiveOptions = {}) {
    let { priority } = options;

    super('while', { priority, format: '{l}{h}{p}', ignore: ['APPEND', 'EXTEND', 'PREPEND', 'SECTION', 'STACK', 'YIELD'] });
  }
}
