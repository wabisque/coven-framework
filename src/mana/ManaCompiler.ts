import { createContext, type CreateContextOptions, Script } from 'node:vm';
import { encodeHtmlEntities } from '@ighx/util';
import type { ManaAssembly, ManaRenderFunction } from '#!';
import { stringify } from '#internal/mana.js';
import { ManaRuntimeError, type ManaTemplate } from '#mana';

export default class ManaCompiler {
  private static readonly HELPERS = { stringify, encodeHtmlEntities } as const;
  private static readonly CONTEXT_OPTIONS: CreateContextOptions = {
    codeGeneration: { strings: false, wasm: false },
    microtaskMode: 'afterEvaluate',
  } as const;

  private readonly assembly: ManaAssembly;
  private function?: ManaRenderFunction;
  private readonly template: ManaTemplate;

  constructor(template: ManaTemplate, assembly: ManaAssembly) {
    this.template = template;
    this.assembly = assembly;
  }

  compile(): ManaRenderFunction {
    return this.function ??= (() => {
      let script: Script;

      return (options = {}) => {
        let { data = {}, sections = {}, inserts = {} } = options;

        for (const key in data) {
          if (!/^[A-Za-z_$][A-Za-z\d_$]*$/.test(key))
            throw new TypeError(`Invalid data key "${key}". Data keys must be valid JavaScript identifiers.`);
        }

        try {
          script ??= new Script(this.assembly.code, this.template.path);

          let state = {
            ...this.template.dependencies,
            ...data,
            [`$template_${this.template.hash}`]: this.template,
            [`$helpers_${this.template.hash}`]: (this.constructor as typeof ManaCompiler).HELPERS,
            [`$subsections_${this.template.hash}`]: {},
            [`$subinserts_${this.template.hash}`]: {},
            [`$sections_${this.template.hash}`]: sections,
            [`$inserts_${this.template.hash}`]: inserts,
          };

          return script.runInContext(createContext(state, (this.constructor as typeof ManaCompiler).CONTEXT_OPTIONS)) as string;
        } catch (error: any) {
          throw Error.isError(error)
            ? new ManaRuntimeError(this.template, this.assembly, error)
            : error;
        }
      }
    })();
  }
}
