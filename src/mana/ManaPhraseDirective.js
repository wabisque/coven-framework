/**
 * @import { ManaCodeSegment, ManaDirectiveOptions, ManaPieceContext, ManaPhraseToken, ManaTemplate } from '#~';
 */

import { ManaPieceDirective } from '#mana';
import { FiniteAutomaton } from '#util';

export default class ManaPhraseDirective extends ManaPieceDirective {
  /**
   * @param {string} tab
   * @param {Pick<ManaDirectiveOptions, 'priority' | 'format'>} [options = {}]
   */
  constructor(tab, options = {}) {
    let { priority, format = `{h}{p^}` } = options;

    super(tab, { priority, format });
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {FiniteAutomaton<ManaPieceContext>} automaton
   * @returns {ManaPhraseToken?}
   */
  _assimulate(template, automaton) {
    const source = template.source.slice(automaton.context.start, automaton.context.index);
    const value = this._extract(this.format, automaton);
    /** @type {ManaPhraseToken} */
    const token = {
      type: 'PHRASE',
      source,
      value,
      tab: this.tab,
      priority: this.priority,
      maps: {
        overall: {
          start: template.position(automaton.context.start),
          end: template.position(automaton.context.index - 1),
        },
      },
    };

    if (automaton.context.params) {
      const offset = source.indexOf('(');
      const index = offset + source.slice(offset).indexOf(automaton.context.params);

      token.maps.params = {
        start: template.position(automaton.context.start + index),
        end: template.position(automaton.context.start + index + automaton.context.params.length - 1),
      };
    }

    return token;
  }

  /**
   * @private
   * @param {string} format
   * @param {FiniteAutomaton<ManaPieceContext>} automaton
   * @returns {ManaCodeSegment[]}
   */
  _extract(format, automaton) {
    /** @type {ManaCodeSegment[]} */
    const segments = [];
    const splits = format.replace(/(^\{)|(\}$)/g, '').split('}{');

    for (const split of splits) {
      const placeholder = split[0];

      if (placeholder == 'p' && !automaton.context.params)
        continue;

      switch (placeholder) {
        case 'h':
          segments.push([placeholder, split.split(':')[1] ?? this.tab.slice(1)]);
          break;
        case 'p':
          segments.push([placeholder, automaton.context.params]);
          break;
      }
    }

    return segments;
  }
}
