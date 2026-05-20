import type { ManaAssembly, ManaRenderFunction, ManaTemplateOptions, ManaToken, ManaTokenizerOptions } from '#!';
import { readFileSync, unwatchFile, watchFile } from 'node:fs';
import { generateHash } from '#internal/mana.js';
import { ManaAssembler, type ManaCacheManager, ManaCompiler, type ManaTemplate, ManaTokenizer } from '#mana';

export default class ManaCache {
  readonly hash: string;
  readonly name: string | null;
  readonly path: string;
  readonly raw: boolean;

  private assembly?: ManaAssembly;
  private readonly manager: ManaCacheManager;
  private p_source: string;
  private renderer?: ManaRenderFunction;
  private stale: boolean;
  private readonly url: URL;

  get source(): string {
    this.refresh();

    return this.p_source;
  }

  constructor(manager: ManaCacheManager, source: string, options: ManaTemplateOptions = {}) {
    let { raw = false } = options;

    this.manager = manager;
    this.raw = raw;
    this.name = this.raw ? null : source;
    this.hash = generateHash(source);

    this.path = this.name ? this.manager.engine.resolve(this.name) : `mana:${this.hash}`;
    this.url = new URL(this.path);

    this.p_source = this.raw ? source : readFileSync(this.url, 'utf8');
    this.stale = false;

    if (!this.raw) {
      const watcher = () => this.stale = true;

      watchFile(this.url, { interval: 0 }, watcher);
      process.on('exit', () => unwatchFile(this.url, watcher));
    }
  }

  assemble(template: ManaTemplate): ManaAssembly {
    this.refresh();

    return this.assembly ??= new ManaAssembler(template, this.tokenize(template)).assemble();
  }

  compile(template: ManaTemplate): ManaRenderFunction {
    this.refresh();

    return this.renderer ??= new ManaCompiler(template, this.assemble(template)).compile();
  }

  test(source: string, options?: ManaTemplateOptions): boolean {
    return this.raw == !!options?.raw && generateHash(source) == this.hash;
  }

  tokenize(template: ManaTemplate, start?: number, options?: ManaTokenizerOptions): ManaToken[] {
    return new ManaTokenizer(template, start, options).tokenize();
  }

  private refresh(): void {
    if (!this.stale || this.raw)
      return;

    const source = readFileSync(this.url, 'utf8');

    if (source != this.p_source) {
      this.p_source = source;

      this.assembly = undefined;
      this.renderer = undefined;
    }

    this.stale = false;
  }
}
