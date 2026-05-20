import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { ManaEngineOptions, ManaTemplateOptions } from '#!';
import { ManaCacheManager, type ManaDirective, ManaTemplate, type ManaView } from '#mana';

export default class ManaEngine {
  private readonly iDependencies: Record<string, any>;
  private readonly iDirectives: ManaDirective[];
  private readonly path: string;
  private readonly registry: ManaCacheManager;

  get dependencies(): Record<string, any> {
    return { ...this.iDependencies };
  }

  get directives(): ManaDirective[] {
    return [...this.iDirectives];
  }

  constructor(options: ManaEngineOptions) {
    let { path } = options;

    this.path = path;
    this.registry = new ManaCacheManager(this);

    this.iDirectives = [];
    this.iDependencies = {};
  }

  provide(dependencies: Record<string, any>): void;
  provide(name: string, value: any): void;
  provide(dependenciesOrName: Record<string, any> | string, value?: any): void {
    if (typeof dependenciesOrName == 'object') {
      if (!Object.keys(dependenciesOrName).length)
        throw new TypeError('provide() requires at least one dependency.');

      for (const name in dependenciesOrName) {
        if (!/^[A-Za-z_$][A-Za-z\d_$]*$/.test(name))
          throw new TypeError(`Invalid dependency name "${name}". Dependency names must be valid JavaScript identifiers (letters, numbers, $, _).`);

        this.iDependencies[name] = dependenciesOrName[name];
      }
    } else
      this.iDependencies[dependenciesOrName] = value;
  }

  render(source: string, options?: ManaTemplateOptions): ManaView {
    return this.template(source, options).render();
  }

  resolve(name: string): string {
    if (!/^[A-Za-z-_$\d\s]+(\.[A-Za-z-_$\d\s]+)*$/.test(name))
      throw new TypeError(`Invalid view path "${name}". View paths must contain only letters, numbers, dots, hyphens, and underscores.`);

    const url = new URL(join(name.split('.').join('/') + '.mana'), this.path);

    if (!existsSync(url))
      throw new Error(`View "${name}" not found. Expected file at: ${url.pathname}`);

    return url.href;
  }

  template(source: string, options: ManaTemplateOptions = {}): ManaTemplate {
    let { raw = false } = options;

    return new ManaTemplate(this, this.registry.pull(source, { raw }), { ...options });
  }

  use(...directives: ManaDirective[]): void {
    if (!directives.length)
      throw new TypeError('extend() requires at least one directive.');

    for (const directive of directives) {
      if (!this.iDirectives.includes(directive))
        this.iDirectives.push(directive);
    }
  }

  uses(directive: ManaDirective): boolean {
    return this.iDirectives.includes(directive);
  }
}
