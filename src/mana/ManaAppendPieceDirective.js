/**
 * @import { ManaAppendToken, ManaDirectiveOptions, ManaPieceContext, ManaSectionToken } from '#~';
 * @import { ManaTemplate } from '#mana';
 * @import { FiniteAutomaton } from '#util';
 */

import { ManaPieceDirective } from '#mana';
import { splitCode } from '#internal/mana.js';

export default class ManaAppendPieceDirective extends ManaPieceDirective {
  /**
   * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}]
   */
  constructor(options = {}) {
    let { priority } = options;

    super('append', { priority, format: '{p}' });
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {FiniteAutomaton<ManaPieceContext>} automaton
   * @returns {ManaAppendToken?}
   */
  _assimulate(template, automaton) {
    const source = template.source.slice(automaton.context.start, automaton.context.index);
    const args = splitCode(automaton.context.params)
      .slice(0, 2)
      .filter(Boolean);

    if (args.length < 2)
      return null;

    /** @type {ManaAppendToken} */
    const token = {
      type: 'APPEND',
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
    };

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
