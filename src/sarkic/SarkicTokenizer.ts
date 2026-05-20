import { FiniteAutomaton, type FiniteAutomatonTransition, sanitizeHttpPath } from '@ighx/util';
import type { SarkicContext, SarkicToken } from '#!';

export default class SarkicTokenizer {
  private static readonly BRACE_ENDS = {
    ')': '(',
    ']': '[',
  } as const;
  private static readonly GENERAL_PATHS = {
    '/': 'SEPARATOR',
    '\\': 'ESCAPE',
    '{': 'PARAMETER',
    '': 'END',
  } as const;
  private static readonly PARAMETER_PATHS = {
    ':': 'PARAMETER_REGEXP',
    '?': 'PARAMETER_OPTIONAL',
    '}': 'PARAMETER_END',
  } as const;
  private static readonly TRANSITIONS = {
    LITERAL: ((context, char = '') => {
      context.type = 'LITERAL';

      if (char in this.GENERAL_PATHS)
        return this.converge(context, char);

      context.value = context.source += char;
      context.index++;
    }) as FiniteAutomatonTransition<SarkicContext, string>,
    SEPARATOR: ((context, char = '') => {
      context.type = 'SEPARATOR';

      if (char != '/')
        return this.converge(context, char);

      context.source += char;
      context.index++;
    }) as FiniteAutomatonTransition<SarkicContext, string>,
    ESCAPE: ((context, char = '') => {
      context.type = 'ESCAPE';

      if (context.value)
        return this.converge(context, char);

      if (!/[\\{]/.test(char))
        return this.cancel(context, char);

      context.source += char;
      context.value += char;
      context.index++;
    }) as FiniteAutomatonTransition<SarkicContext, string>,
    PARAMETER: ((context, char = '') => {
      context.type = 'PARAMETER';

      if (!/[A-Za-z_$\s]/.test(char))
        throw new SyntaxError(`Unexpected character "${char}" in route parameter at position ${context.index}. Expected parameter name or space " ".`);

      const valid = /[A-Za-z_$]/.test(char);

      context.source += char;
      context.value += valid ? char : '';
      context.index++;

      return valid ? 'PARAMETER_NAME' : null;
    }) as FiniteAutomatonTransition<SarkicContext, string>,
    PARAMETER_NAME: ((context, char = '') => {
      if (!/[A-Za-z_$:?}\d\s]/.test(char))
        throw new SyntaxError(`Unexpected character "${char}" after parameter name at position ${context.index}. Expected "}", "?", or ":".`);

      const change = /\s/.test(char) ? 'PARAMETER_NAME_END' : this.PARAMETER_PATHS[char as keyof typeof this.PARAMETER_PATHS];

      if (change && context.tokens.some((token) => token.type == 'PARAMETER' && token.value == context.value))
        throw new Error(`Duplicate parameter "{${context.value}}". Each parameter name must be unique within a route.`);

      context.source += char;
      context.value += change ? '' : char;
      context.index++;

      return change;
    }) as FiniteAutomatonTransition<SarkicContext, string>,
    PARAMETER_NAME_END: ((context, char = '') => {
      if (!/[:?}\s]/.test(char))
        throw new SyntaxError(`Unexpected character "${char}" after parameter name at position ${context.index}. Expected "}", "?", or ":".`);

      context.source += char;
      context.index++;

      return this.PARAMETER_PATHS[char as keyof typeof this.PARAMETER_PATHS];
    }) as FiniteAutomatonTransition<SarkicContext, string>,
    PARAMETER_REGEXP: ((context, char = '') => {
      if (!/[(\s]/.test(char))
        throw new SyntaxError(`Unexpected character "${char}" at position ${context.index}. Expected "(" to begin constraint pattern.`);

      const braced = char == '(';

      context.source += char;
      context.regexp += braced ? char : '';
      context.index++;

      return braced ? 'PARAMETER_REGEXP_VALUE' : null;
    }) as FiniteAutomatonTransition<SarkicContext, string>,
    PARAMETER_REGEXP_VALUE: ((context, char = '') => {
      context.source += char;
      context.regexp += char;

      if (char == ')' && !context.braces)
        return 'PARAMETER_REGEXP_END';

      const brace = context.braces.slice(-1);

      if (/[)\]]/.test(char) && !brace)
        throw new SyntaxError(`Unexpected character "${char}" at position ${context.index}.`);

      if (brace == '\\')
        context.braces = context.braces.slice(0, -1);
      else if (/[[()\]\\]/.test(char)) {
        if (brace == this.BRACE_ENDS[char as keyof typeof this.BRACE_ENDS])
          context.braces = context.braces.slice(0, -1);
        else if (char != '[' || char != brace)
          context.braces += char;
      }

      context.index++;
    }) as FiniteAutomatonTransition<SarkicContext, string>,
    PARAMETER_REGEXP_END: ((context, char = '') => {
      if (!/[?}\s]/.test(char))
        throw new SyntaxError(`Unexpected character "${char}" in constraint pattern at position ${context.index}. Expected "}" or "?".`);

      context.source += char;
      context.index++;

      return this.PARAMETER_PATHS[char as keyof typeof this.PARAMETER_PATHS];
    }) as FiniteAutomatonTransition<SarkicContext, string>,
    PARAMETER_OPTIONAL: ((context, char = '') => {
      if (!/[}\s]/.test(char))
        throw new SyntaxError(`Unexpected character "${char}" after pattern at position ${context.index}. Expected "}".`);

      context.source += char;
      context.optional = true;
      context.index++;

      return this.PARAMETER_PATHS[char as keyof typeof this.PARAMETER_PATHS];
    }) as FiniteAutomatonTransition<SarkicContext, string>,
    PARAMETER_END: ((context, char = '') => {
      if (char == '{')
        throw new SyntaxError('Unexpected "{" immediately after "}". Parameters must be separated by literal or separator characters.');

      const token = context.tokens.findLast((token) => token.type == 'PARAMETER' && token.optional);

      if (token && !context.optional)
        throw new Error(`Required parameter "{${context.value}}" cannot follow optional parameter "{${token.value}?}". All required parameters must come before optional parameters.`);

      context.index++;

      return this.converge(context, char);
    }) as FiniteAutomatonTransition<SarkicContext, string>,
  } as const;

  private static cancel(context: SarkicContext, char: string): string {
    const change = this.GENERAL_PATHS[char as keyof typeof this.GENERAL_PATHS];
    const token = context.tokens.at(-1);

    if (context.type == 'ESCAPE' && token?.type != 'SEPARATOR' && context.source) {
      context.tokens.push({ type: 'SEPARATOR', source: context.source, value: '/' });
      context.source = char;
      context.value = change && change != 'SEPARATOR' ? '' : char;
    } else if (change) {
      if (token?.type == 'LITERAL')
        token.value = token.source += context.source;
      else if (context.source)
        context.tokens.push({ type: 'LITERAL', source: context.source, value: context.source });

      if (change != 'END')
        context.type = change;

      context.source = char;
      context.value = change && change != 'SEPARATOR' ? '' : char;
    } else {
      context.type = 'LITERAL';
      context.value = context.source += char;

      if (token?.type == 'LITERAL') {
        context.value = context.source = token.source + context.source;
        context.tokens.pop();
      }
    }

    context.regexp = '';
    context.optional = false;
    context.index++;

    return change ?? 'LITERAL';
  }

  private static converge(context: SarkicContext, char: string): string {
    if (context.braces)
      throw new SyntaxError(`Unclosed brace in constraint pattern. Missing "${context.braces.at(-1) === '(' ? ')' : ']'}".`);

    if (context.source) {
      let token: SarkicToken;

      if (context.type == 'PARAMETER') {
        token = {
          type: context.type,
          source: context.source,
          value: context.value,
          regexp: context.regexp || null,
          optional: context.optional,
        };
      } else
        token = { type: context.type, source: context.source, value: context.value };

      context.tokens.push(token);
    }

    const change = this.GENERAL_PATHS[char as keyof typeof this.GENERAL_PATHS];

    context.source = char;
    context.value = change && change != 'SEPARATOR' ? '' : char;
    context.regexp = '';
    context.optional = false;
    context.index++;

    return change ?? 'LITERAL';
  }

  private readonly automaton: FiniteAutomaton<SarkicContext, string>;
  private readonly signature: string;

  constructor(signature: string) {
    this.signature = sanitizeHttpPath(signature).replace(/\/$/g, '');

    this.automaton = new FiniteAutomaton(
      {
        type: 'LITERAL',
        tokens: [],
        index: 0,
        braces: '',
        source: '',
        value: '',
        regexp: '',
        optional: false,
      },
      new.target.TRANSITIONS,
      'LITERAL',
      ['END'],
    );
  }

  tokenize(): SarkicToken[] {
    if (!this.automaton.run(this.signature))
      throw new SyntaxError('Unexpected end of route signature. Missing "}" to close parameter.');

    return this.automaton.context.tokens;
  }
}
