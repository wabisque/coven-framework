import type { ManaDirectiveOptions, ManaToken, ManaTokenizerOptions } from '#!';
import { type ManaTemplate } from '#mana';

export default abstract class ManaDirective {
  protected static readonly BRACE_ENDS = {
    ')': '(',
    ']': '[',
    '}': '{',
  } as const;

  readonly cap: string;
  readonly priority: number;
  readonly tab: string;

  constructor(tab: string, options: ManaDirectiveOptions = {}) {
    if (new.target == ManaDirective)
      throw new TypeError('Cannot instantiate abstract class ManaDirective.');

    let { cap = '', priority = 0 } = options;

    if (!tab)
      throw new TypeError('Directive tab cannot be empty.');

    if (priority < -1)
      throw new RangeError(`Invalid priority ${priority}. Priority must be -1 or greater.`);

    this.tab = tab;
    this.cap = cap;
    this.priority = priority | 0;
  }

  abstract engage(template: ManaTemplate, start: number, options?: ManaTokenizerOptions): ManaToken | null

  abstract test(template: ManaTemplate, start: number): boolean;
}
