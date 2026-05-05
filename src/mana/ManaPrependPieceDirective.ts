/**
 * @
 * @import { ManaTemplate } from '#mana';
 * @import { FiniteAutomaton } from '#util';
 */
import type { ManaDirectiveOptions, ManaPieceContext, ManaPrependToken } from '#~';
import { ManaPieceDirective, type ManaTemplate } from '#mana';
import { splitCode } from '#internal/mana.js';
import { type FiniteAutomaton } from '#util';

export default class ManaPrependPieceDirective extends ManaPieceDirective {
  constructor(options: ManaDirectiveOptions = {}) {
    let { priority } = options;

    super('prepend', { priority, format: '{p}' });
  }

  protected override assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaPieceContext>): ManaPrependToken | null {
    const source = template.source.slice(automaton.context.start, automaton.context.index);
    const args = splitCode(automaton.context.params)
      .slice(0, 2)
      .filter(Boolean);

    if (args.length < 2)
      return null;

    const token = {
      type: 'PREPEND',
      source,
      value: { params: args },
      tab: this.tab,
      priority: this.priority,
      maps: {
        overall: {
          start: template.position(automaton.context.start),
          end: template.position(automaton.context.index - 1),
        },
        params: [],
      },
    } as ManaPrependToken;

    let marker = this.tab.length;

    for (const arg of args) {
      const offset = automaton.context.start + (marker += source.slice(marker).indexOf(arg));

      token.maps.params.push({
        start: template.position(offset),
        end: template.position(offset + arg.length - 1),
      });

      marker += arg.length;
    }

    return token;
  }
}
