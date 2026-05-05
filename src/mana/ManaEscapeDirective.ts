import type { ManaDirectiveOptions, ManaPlainToken, ManaTokenizerOptions } from '#~';
import { ManaDirective, type ManaTemplate } from '#mana';

export default class ManaEscapeDirective extends ManaDirective {
  constructor(options: ManaDirectiveOptions = {}) {
    let { priority } = options;

    super('@', { priority });
  }

  override engage(template: ManaTemplate, start: number, options: ManaTokenizerOptions = {}): ManaPlainToken | null {
    let { fallback } = options

    if (!this.test(template, start))
      return null;

    const target = template.sample(start + this.tab.length, { safe: true })?.source
      ?? template.source.slice(start + this.tab.length).match(fallback ?? '')?.[0];

    if (!target)
      return null;

    return {
      type: 'ESCAPE',
      source: this.tab + target,
      value: target,
      tab: this.tab,
      priority: this.priority,
    };
  }

  override test(template: ManaTemplate, start: number): boolean {
    return this.tab == template.source.slice(start, start + this.tab.length);
  }
}
