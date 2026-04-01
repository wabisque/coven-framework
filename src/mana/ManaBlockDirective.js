/**
 * @import { ManaChunkContext, ManaBlockToken, ManaCodeSegment, ManaDirectiveOptions } from '#~';
 * @import { ManaTemplate } from '#mana';
 */

import { ManaChunkDirective } from '#mana';
import { FiniteAutomaton } from '#util';

export default class ManaBlockDirective extends ManaChunkDirective {
  /**
   * @param {string} tab
   * @param {Pick<ManaDirectiveOptions, 'priority' | 'format' | 'embedded' | 'directives' | 'ignore'>} [options = {}]
   */
  constructor(tab, options = {}) {
    let { priority, format = '{h}{p}', embedded = false, directives = [], ignore } = options;

    if (!format.replace(/|/g, '').trim())
      throw new TypeError(`Invalid format "${format}".`);

    super(tab, { priority, format, embedded, directives, ignore });
  }

  /**
   * @override
   * @param {ManaTemplate} template
   * @param {FiniteAutomaton<ManaChunkContext>} automaton
   * @returns {ManaBlockToken?}
   */
  _assimulate(template, automaton) {
    const source = template.source.slice(automaton.context.start, automaton.context.index);
    const [headFormat = '', tailFormat = ''] = this._format.split('|');
    const head = this._extract(headFormat, automaton);
    const tail = this._extract(tailFormat, automaton);

    /** @type {ManaBlockToken} */
    const token = {
      type: 'BLOCK',
      source,
      value: { body: automaton.context.tokens, head, tail },
      tab: this.tab,
      cap: this.cap,
      priority: this.priority,
      maps: {
        overall: {
          start: template.position(automaton.context.start),
          end: template.position(automaton.context.index - 1),
        },
      },
    };

    if (automaton.context.label) {
      const marker = source.indexOf(':');
      const offset = automaton.context.start + marker + source.slice(marker).indexOf(automaton.context.label);

      token.maps.label = {
        start: template.position(offset),
        end: template.position(offset + automaton.context.label.length - 1),
      };
    }

    if (automaton.context.params) {
      const marker = source.indexOf('(');
      const offset = automaton.context.start + source.slice(marker).indexOf(automaton.context.params);

      token.maps.params = {
        start: template.position(offset),
        end: template.position(+ automaton.context.params.length + automaton.context.params.length - 1),
      };
    }

    if (automaton.context.tether.length)
      token.tether = automaton.context.tether;

    return token;
  }

  /**
   * @private
   * @param {string} format
   * @param {FiniteAutomaton<ManaChunkContext>} automaton
   * @returns {ManaCodeSegment[]}
   */
  _extract(format, automaton) {
    /** @type {ManaCodeSegment[]} */
    const segments = [];
    const splits = format
      .replace(/(^\{)|(\}$)/g, '')
      .split('}{')
      .filter(Boolean);

    for (const split of splits) {
      const segment = [split[0]];

      if (split[0] == 'l' && !automaton.context.label || split[0] == 'p' && !automaton.context.params)
        continue;

      if (split[0] == 'c')
        segment.push(':');
      else if (split[0] == 'h')
        segment.push(split.split(':')[1] ?? this.tab.slice(1));
      else if (split[0] == 'l')
        segment.push(automaton.context.label);
      else if (split[0] == 'p')
        segment.push(automaton.context.params);
      else if (split[0] == 't')
        segment.push(split.split(':')[1]);

      segments.push(/** @type {ManaCodeSegment} */(segment));
    }

    return segments;
  }
}
