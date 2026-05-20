import type { ManaToken, ManaTokenizerOptions } from '#!';
import { type ManaDirective, type ManaTemplate } from '#mana';

export default class ManaTokenizer {
  private readonly bail: boolean;
  private readonly breakpoint?: RegExp;
  private buffer: string;
  private char: string;
  private done: boolean;
  private readonly ignore?: ManaToken['type'][];
  private index: number;
  private readonly scope: ManaDirective[][];
  private readonly template: ManaTemplate;
  private readonly tokens: ManaToken[];

  constructor(template: ManaTemplate, start: number = 0, options: ManaTokenizerOptions = {}) {
    let { scope = [], ignore, breakpoint, bail = false } = options;

    this.template = template;
    this.index = start;
    this.scope = scope;
    this.ignore = ignore;
    this.breakpoint = breakpoint;
    this.bail = bail;

    this.tokens = [];

    this.done = false;
    this.buffer = '';
    this.char = this.template.source[this.index];
  }

  tokenize(): ManaToken[] {
    if (!this.done) {
      do {
        const broken = this.breakpoint?.test(this.template.source.slice(this.index)) ?? false;

        if (broken || !this.char) {
          this.converge();

          break;
        }

        const token = this.template.sample(this.index, { scope: this.scope, ignore: this.ignore, breakpoint: this.breakpoint, fallback: this.breakpoint });

        if (token && !this.ignore?.includes(token.type)) {
          this.converge();

          if (token.type == 'BLOCK' && token.scoped && this.bail)
            break;

          this.tokens.push(token);
          this.index += token.source.length - 1;
        } else
          this.buffer += this.char;

        this.char = this.template.source[this.index + 1] ?? '';
      } while (this.index++ < this.template.source.length);

      // Token formatting
      for (let index = 0; index < this.tokens.length; index++) {
        const token = this.tokens[index];
        const next = this.tokens[index + 1];
        const prev = this.tokens[index - 1];
        const nextRegexp = /^[^\S\n\t]*(\n|\r|\r\n|$)/g;
        const prevRegexp = /(^|\n|\r|\r\n)[^\S\n\t]*$/g;

        if (token.type == 'LITERAL') {
          if (next?.type == 'BLOCK')
            token.value = token.value.replace(prevRegexp, '$1');
          else if (/^APPEND|EXTEND|PHRASE|PREPEND|SCRIPT|SECTION$/.test(next?.type ?? ''))
            token.value = token.value.replace(prevRegexp, '');
        } else if (token.type == 'EXPRESSION') {
          const check = token.mute
            && prev?.type == 'LITERAL' && prevRegexp.test(prev.value)
            && (!next || next.type == 'LITERAL' && nextRegexp.test(next.value));

          if (check && prev)
            prev.value = prev.value.replace(prevRegexp, '');

          if (check && next)
            next.value = next.value.replace(nextRegexp, '$1');
        }
      }

      this.done = true;
    }

    return this.tokens;
  }

  private converge(): void {
    if (this.buffer) {
      this.tokens.push({
        type: 'LITERAL',
        source: this.buffer,
        value: this.buffer,
        priority: 0,
      });
    }

    this.buffer = '';
  }
}
