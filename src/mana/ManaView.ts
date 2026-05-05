import type { ManaAssembly, ManaRenderFunction, ManaTemplate, ManaToken } from '#~';

export default class ManaView {
  readonly assembly: ManaAssembly;
  readonly function: ManaRenderFunction;
  readonly output: string;
  readonly template: ManaTemplate;
  readonly tokens: ManaToken[];

  constructor(template: ManaTemplate) {
    this.template = template;

    this.tokens = this.template.tokenize();
    this.assembly = this.template.assemble();
    this.function = this.template.compile();
    this.output = this.function({
      data: this.template.data,
      sections: this.template.sections,
      inserts: this.template.inserts
    });
  }

  toString(): string {
    return this.output;
  }
}
