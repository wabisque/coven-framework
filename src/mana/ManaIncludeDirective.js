/**
 * @import { ManaDirectiveOptions, ManaIncludeToken, ManaPieceContext } from '#~';
 * @import { ManaTemplate } from '#mana';
 * @import { FiniteAutomaton } from '#util';
 */

import { ManaPieceDirective, ManaSyntaxError } from '#mana';
import { splitCode } from '#internal/mana.js';

export default class ManaIncludeDirective extends ManaPieceDirective {
  /**
   * @param {Pick<ManaDirectiveOptions, 'priority'>} [options = {}]
   */
  constructor(options = {}) {
    let { priority } = options;

    super('include', { priority, format: '{p}' });
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {FiniteAutomaton<ManaPieceContext>} automaton
   * @returns {ManaIncludeToken?}
   */
  _assimulate(template, automaton) {
    const source = template.source.slice(automaton.context.start, automaton.context.index);
    const args = splitCode(automaton.context.params).slice(0, 2);

    if (!args.length)
      throw new ManaSyntaxError(template, automaton.context.start, this.tab.length, `${this.tab} directive requires at least one argument.`);

    /** @type {ManaIncludeToken} */
    const token = {
      type: 'INCLUDE',
      source,
      value: args,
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
