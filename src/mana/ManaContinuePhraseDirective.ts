import type { ManaDirectiveOptions } from '#~';
import { ManaPhraseDirective } from '#mana';

export default class ManaContinuePhraseDirective extends ManaPhraseDirective {
  constructor(options: ManaDirectiveOptions = {}) {
    let { priority } = options;

    super('continue', { priority });
  }
}
