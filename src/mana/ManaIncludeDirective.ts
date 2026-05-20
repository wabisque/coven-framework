import { type FiniteAutomaton } from '@ighx/util';
import type { ManaDirectiveOptions, ManaIncludeToken, ManaPieceContext } from '#!';
import { ManaPieceDirective, ManaSyntaxError, type ManaTemplate } from '#mana';
import { splitCode } from '#internal/mana.js';

export default class ManaIncludeDirective extends ManaPieceDirective {
  constructor(options: ManaDirectiveOptions = {}) {
    let { priority } = options;

    super('include', { priority, format: '{p}' });
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {FiniteAutomaton<ManaPieceContext>} automaton
   * @returns {ManaIncludeToken?}
   */
  protected override assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaPieceContext>): ManaIncludeToken | null {
    const source = template.source.slice(automaton.context.start, automaton.context.index);
    const value = splitCode(automaton.context.params).slice(0, 2);

    if (!value.length)
      throw new ManaSyntaxError(template, automaton.context.start, this.tab.length, `${this.tab} directive requires at least one argument.`);

    const token = {
      type: 'INCLUDE',
      source,
      value,
      tab: this.tab,
      priority: this.priority,
      maps: {
        overall: {
          start: template.position(automaton.context.start),
          end: template.position(automaton.context.index - 1),
        },
        params: [],
      },
    } as ManaIncludeToken;

    let marker = this.tab.length;

    for (const arg of value) {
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
