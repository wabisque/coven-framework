/**
 * @import { ManaChunkContext, ManaBlockToken, ManaCodeSegment, ManaDirectiveOptions } from '#~';
 * @import { ManaTemplate } from '#mana';
 */

import { ManaChunkDirective } from '#mana';
import { FiniteAutomaton } from '#util';

export default class ManaBlockDirective extends ManaChunkDirective {
  /**
   * @param {string} tab
   * @param {Pick<ManaDirectiveOptions, 'priority' | 'format' | 'embedded' | 'directives'>} [options = {}]
   */
  constructor(tab, options = {}) {
    let { priority, format = '{h}{p}', embedded = false, directives = [] } = options;

    if (!format.replace(/|/g, '').trim())
      throw new TypeError(`Invalid format "${format}".`);

    super(tab, { priority, format, embedded, directives });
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
      const offset = source.indexOf(':');
      const index = offset + source.slice(offset).indexOf(automaton.context.label);

      token.maps.label = {
        start: template.position(automaton.context.start + index),
        end: template.position(automaton.context.start + index + automaton.context.label.length - 1),
      };
    }

    if (automaton.context.params) {
      const offset = source.indexOf('(');
      const index = offset + source.slice(offset).indexOf(automaton.context.params);

      token.maps.params = {
        start: template.position(automaton.context.start + index),
        end: template.position(automaton.context.start + index + automaton.context.params.length - 1),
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
    const splits = format.replace(/(^\{)|(\}$)/g, '').split('}{');

    for (const split of splits) {
      const placeholder = split[0];

      if (placeholder == 'l' && !automaton.context.label || placeholder == 'p' && !automaton.context.params)
        continue;

      switch (placeholder) {
        case 'c':
          segments.push([placeholder, ':']);
          break;
        case 'h':
          segments.push([placeholder, split.split(':')[1] ?? this.tab.slice(1)]);
          break;
        case 'l':
          segments.push([placeholder, automaton.context.label]);
          break;
        case 'p':
          segments.push([placeholder, automaton.context.params]);
          break;
        case 't':
          segments.push(['t', split.split(':')[1]]);
          break;
      }
    }

    return segments;
  }
}
