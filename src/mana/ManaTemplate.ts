import type { ManaAssembly, ManaRenderFunction, ManaToken, ManaPosition, ManaTemplateOptions, ManaTokenizerOptions, ManaSectionPlaceholder } from '#~';
import { getLine, getPosition } from '#internal/mana.js';
import { type ManaCache, type ManaDirective, type ManaEngine, ManaView } from '#mana';

export default class ManaTemplate {
  readonly data: Record<string, any>;
  readonly inserts: Record<string, string[][]>;
  readonly sections: Record<string, (string | ManaSectionPlaceholder)[][]>;

  private readonly cache: ManaCache;
  private readonly engine: ManaEngine;
  private readonly tracks: string[];
  private view?: ManaView;

  get dependencies(): Record<string, any> {
    return this.engine.dependencies;
  }

  get hash(): string {
    return this.cache.hash;
  }

  get name(): string | null {
    return this.cache.name;
  }

  get path(): string {
    return this.cache.path;
  }

  get source(): string {
    return this.cache.source;
  }

  constructor(engine: ManaEngine, cache: ManaCache, options: ManaTemplateOptions = {}) {
    let { data = {}, sections = {}, inserts = {}, tracks = [] } = options;

    this.engine = engine;
    this.cache = cache;

    this.data = data;
    this.sections = sections;
    this.inserts = inserts;
    this.tracks = tracks;
  }

  assemble(): ManaAssembly {
    return this.cache.assemble(this);
  }

  compile(): ManaRenderFunction {
    return this.cache.compile(this);
  }

  extend(source: string, options: ManaTemplateOptions = {}): string {
    let { sections, inserts, raw } = options;

    return this.join(source, { sections, inserts, raw });
  }

  include(source: string, options: ManaTemplateOptions = {}): string {
    let { data, raw } = options;

    return this.join(source, { data, raw });
  }

  inject(state?: Record<string, any>): Record<string, any> {
    return { ...this.engine.dependencies, ...state };
  }

  line(number: number): string {
    return getLine(this.source, number)
  }

  position(index: number): ManaPosition {
    return getPosition(this.source, index);
  }

  render(): ManaView {
    return this.view ??= new ManaView(this);
  }

  sample(index: number, options: ManaTokenizerOptions = {}): ManaToken | null {
    let { scope, breakpoint, fallback, ignore, safe } = options;

    return this.escavate(index, { scope, breakpoint, fallback, ignore, safe });
  }

  tokenize(start: number = 0, options?: ManaTokenizerOptions): ManaToken[] {
    return this.cache.tokenize(this, start, options);
  }

  uses(directive: ManaDirective): boolean {
    return this.engine.uses(directive);
  }

  private escavate(index: number, options: ManaTokenizerOptions = {}): ManaToken | null {
    let { scope, breakpoint, fallback = breakpoint, ignore, bail = !scope, safe = false } = options;
    const scoped = !bail && !!scope;
    const stack = (bail ? null : scope) ?? [this.engine.directives];
    let result = null as ManaToken | null;

    for (const directives of stack) {
      for (const directive of directives) {
        const priority = result?.priority ?? 0;
        const specificity = result && 'tab' in result ? result.tab.length : 0;
        const check = directive.test(this, index)
          && ((priority >= 0 && (directive.priority > priority || directive.priority == -1))
            || (directive.priority == priority && directive.tab.length > specificity));

        if (check) {
          try {
            const token = directive.engage(this, index, { breakpoint: scoped ? breakpoint : undefined, fallback, scope, ignore });

            if (token) {
              if (token.type == 'BLOCK')
                token.scoped = scoped;

              result = token;
            }
          } catch (error) {
            if (!safe)
              throw error;

            result = {
              type: 'VOID',
              source: directive.cap,
              value: directive.cap,
              priority: 0,
            };
          }
        }
      }

      if (result)
        break;
    }

    if (!bail)
      result ??= this.escavate(index, { breakpoint, scope, ignore, bail: true });

    return result;
  }

  private join(source: string, options: ManaTemplateOptions = {}): string {
    let { data = {}, sections = {}, inserts = {}, raw } = options;
    let tracks = [...this.tracks];

    for (const key in this.data) {
      if (!Object.hasOwn(data, key))
        data[key] = this.data[key];
    }

    if (this.name)
      tracks.push(this.name);

    if (!raw && tracks.includes(source))
      throw new Error(`Circular template joint detected: ${tracks.join(' → ')} → ${source}`);

    return this.engine.render(source, { data, sections, inserts, tracks, raw }).output;
  }
}
