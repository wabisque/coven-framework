import { type FiniteAutomaton } from '@ighx/util';
import type { ManaDirectiveOptions, ManaPieceContext, ManaSectionToken } from '#!';
import { ManaPieceDirective, type ManaTemplate } from '#mana';
import { splitCode } from '#internal/mana.js';

export default class ManaSectionPieceDirective extends ManaPieceDirective {
  constructor(options: ManaDirectiveOptions = {}) {
    let { priority } = options;

    super('section', { priority, format: '{p}' });
  }

  protected override assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaPieceContext>): ManaSectionToken | null {
    const source = template.source.slice(automaton.context.start, automaton.context.index);
    const args = splitCode(automaton.context.params)
      .slice(0, 2)
      .filter(Boolean);

    if (args.length < 2)
      return null;

    const token = {
      type: 'SECTION',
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
    } as ManaSectionToken;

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
