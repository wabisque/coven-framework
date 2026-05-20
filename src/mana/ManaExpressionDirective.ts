import { FiniteAutomaton, type FiniteAutomatonTransition } from '@ighx/util';
import type { ManaDirectiveOptions, ManaExpressionContext, ManaExpressionToken } from '#!';
import { ManaDirective, type ManaTemplate } from '#mana';

export default class ManaExpressionDirective extends ManaDirective {
  private static readonly TRANSITIONS = {
    BODY: ((context, char = '') => {
      if (!context.braces && context.cap[0] == char) {
        context.index++;
        context.end += char;

        return 'CAP';
      }

      const brace = context.braces.at(-1) ?? '';
      const general = /[([{]/.test(brace);

      context.index++;
      context.body += char;

      if (general) {
        if (/[([{'"`]/.test(char))
          context.braces += char;
        else if (this.BRACE_ENDS[char as keyof typeof this.BRACE_ENDS] == brace)
          context.braces = context.braces.slice(0, -1);

        return;
      }

      switch (char) {
        case '\'':
        case '"':
        case '`':
          context.braces = char == brace ? context.braces.slice(0, -1) : context.braces;

          return;
        case '\\':
          return 'ESCAPE';
        case '$':
          return brace == '`' ? 'INTERPOLATION' : null;
        default:
          return;
      }
    }) as FiniteAutomatonTransition<ManaExpressionContext, string>,
    ESCAPE: ((context, char = '') => {
      context.index++;
      context.body += char;

      return 'BODY';
    }) as FiniteAutomatonTransition<ManaExpressionContext, string>,
    INTERPOLATION: ((context, char = '') => {
      context.index++;
      context.body += char;
      context.braces += char == '{' ? char : '';

      return char == '\\' ? 'ESCAPE' : 'BODY';
    }) as FiniteAutomatonTransition<ManaExpressionContext, string>,
    CAP: ((context, char = '') => {
      context.index++;
      context.end += context.end.length < context.cap.length ? char : '';

      if (!context.cap.startsWith(context.end)) {
        context.body += context.end;
        context.end = '';

        return 'BODY';
      }

      return context.end.length == context.cap.length ? 'END' : null;
    }) as FiniteAutomatonTransition<ManaExpressionContext, string>,
  } as const;

  private readonly mute: boolean;
  private readonly safe: boolean;

  constructor(tab: `{${string}`, cap: `${string}}`, options: ManaDirectiveOptions = {}) {
    let { priority, safe = false, mute = false } = options;

    if (!cap)
      throw new TypeError('Cap cannot be an empty string.');

    super(tab, { cap, priority });

    this.safe = safe;
    this.mute = mute;
  }

  override engage(template: ManaTemplate, start: number): ManaExpressionToken | null {
    if (!this.test(template, start))
      return null;

    const automaton = new FiniteAutomaton(
      {
        template,
        tab: this.tab,
        cap: this.cap,
        start,
        index: start + this.tab.length,
        braces: '',
        body: '',
        end: '',
      },
      (this.constructor as typeof ManaExpressionDirective).TRANSITIONS,
      'BODY',
      ['END'],
    );

    automaton.run(template.source.slice(start + this.tab.length));

    if (!this.mute && (!automaton.done || !automaton.context.body))
      return null;

    automaton.context.body = automaton.context.body.trim();

    const source = template.source.slice(start, automaton.context.index);
    const offset = start + this.tab.length + source.slice(this.tab.length).indexOf(automaton.context.body);

    return {
      type: 'EXPRESSION',
      source,
      value: automaton.context.body,
      tab: this.tab,
      cap: this.cap,
      priority: this.priority,
      safe: this.safe,
      mute: this.mute,
      maps: {
        overall: {
          start: template.position(automaton.context.start),
          end: template.position(automaton.context.index - 1),
        },
        body: {
          start: template.position(offset),
          end: template.position(offset + automaton.context.body.length - 1),
        },
      },
    };
  }

  override test(template: ManaTemplate, start: number): boolean {
    return this.tab == template.source.slice(start, start + this.tab.length);
  }
}
