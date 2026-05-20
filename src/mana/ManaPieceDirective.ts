import { FiniteAutomaton, type FiniteAutomatonTransition } from '@ighx/util';
import type { ManaDirectiveOptions, ManaPieceContext, ManaToken } from '#!';
import { ManaDirective, ManaSyntaxError, type ManaTemplate } from '#mana';

export default abstract class ManaPieceDirective extends ManaDirective {
  private static readonly TRANSITIONS = {
    TAB: ((context, char = '') => {
      if (!context.parameterized)
        return 'END';

      context.index++;

      if (/\s/.test(char))
        return 'TAB_END';

      switch (char) {
        case '(':
          context.params = context.braces = char;

          return 'PARAMETER';
        default:
          return 'END';
      }
    }) as FiniteAutomatonTransition<ManaPieceContext, string>,
    TAB_END: ((context, char = '') => {
      if (!context.parameterized) {
        context.index = context.start + context.tab.length;

        return 'END';
      }

      context.index++;

      if (/\s/.test(char))
        return;

      switch (char) {
        case '(':
          context.params = context.braces = char;

          return 'PARAMETER';
        default:
          context.index = context.start + context.tab.length;

          return 'END';
      }
    }) as FiniteAutomatonTransition<ManaPieceContext, string>,
    PARAMETER: ((context, char = '') => {
      const brace = context.braces.at(-1)!;
      const general = /[([{]/.test(brace);

      context.index++;
      context.params += char;

      if (general) {
        if (/[([{'"`]/.test(char))
          context.braces += char;
        else if (this.BRACE_ENDS[char as keyof typeof this.BRACE_ENDS] == brace)
          context.braces = context.braces.slice(0, -1);

        if (!context.braces)
          return 'END';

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
    }) as FiniteAutomatonTransition<ManaPieceContext, string>,
    ESCAPE: ((context, char = '') => {
      context.index++;
      context.params += char;

      return 'PARAMETER';
    }) as FiniteAutomatonTransition<ManaPieceContext, string>,
    INTERPOLATION: ((context, char = '') => {
      context.index++;
      context.params += char;
      context.braces += char == '{' ? char : '';

      return char == '\\' ? 'ESCAPE' : 'PARAMETER';
    }) as FiniteAutomatonTransition<ManaPieceContext, string>,
  };

  readonly format: string;
  readonly parameterized: boolean;

  private readonly regexp: RegExp;

  constructor(tab: string, options: ManaDirectiveOptions = {}) {
    if (new.target == ManaPieceDirective)
      throw new TypeError('Cannot instantiate abstract class ManaPieceDirective.');

    let { priority, format = '' } = options;

    if (!tab)
      throw new TypeError(`Invalid tab "${tab}". Tab cannot be empty.`);

    if (!/^[A-Za-z_][A-Za-z_\d]*$/.test(tab))
      throw new TypeError(`Invalid tab "${tab}". Tab must be a valid JavaScript identifier.`);

    super(`@${tab}`, { priority });

    this.validate(format);

    this.format = format;
    this.parameterized = /p/.test(this.format);
    // @ts-ignore
    this.regexp = new RegExp(`^${RegExp.escape(this.tab)}(?![A-Za-z_\d])`);
  }

  override engage(template: ManaTemplate, start: number): ReturnType<typeof this.assimulate> | null {
    if (!this.test(template, start))
      return null;

    const automaton = new FiniteAutomaton(
      {
        tab: this.tab,
        start,
        index: start + this.tab.length,
        braces: '',
        params: '',
        parameterized: this.parameterized,
      },
      (this.constructor as typeof ManaPieceDirective).TRANSITIONS,
      'TAB',
      ['END'],
    );

    while (!automaton.next(template.source[automaton.context.index]) && automaton.context.index < template.source.length);

    if (!automaton.done)
      throw new ManaSyntaxError(template, automaton.context.start, this.tab.length, `Unexpected end of file while parsing ${this.tab}.`);

    automaton.context.params = automaton.context.params.replace(/(^\(\s*)|(\s*\)$)/g, '');

    return this.assimulate(template, automaton);
  }

  override test(template: ManaTemplate, start: number): boolean {
    return this.regexp.test(template.source.slice(start));
  }

  protected abstract assimulate(template: ManaTemplate, automaton: FiniteAutomaton<ManaPieceContext>): ManaToken | null;

  private validate(format: string): void {
    const regexp = /^(\{(h(:[A-Za-z_][A-Za-z_\d]*)?|p)\})+$/;
    const check = !format
      || regexp.test(format)
      && format
        .replace(/(^\{)|(\}$)/g, '')
        .split('}{')
        .every((split, index, array) => !array
          .some((other, otherIndex) => otherIndex != index && other[0] == split[0]));

    if (!check)
      throw new TypeError(`Invalid format "${format}".`);
  }
}
