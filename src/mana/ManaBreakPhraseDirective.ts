import type { ManaDirectiveOptions } from '#~';
import { ManaPhraseDirective } from '#mana';

export default class ManaBreakPhraseDirective extends ManaPhraseDirective {
  constructor(options: ManaDirectiveOptions = {}) {
    let { priority } = options;

    super('break', { priority });
  }
}
