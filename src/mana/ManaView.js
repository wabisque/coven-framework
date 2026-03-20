/**
 * @import { ManaAssembly, ManaRenderFunction, ManaTemplate, ManaToken } from '#~';
 */

export default class ManaView {
  /**
   * @readonly
   * @type {ManaAssembly}
   */
  assembly;
  /**
   * @readonly
   * @type {ManaRenderFunction}
   */
  function;
  /**
   * @readonly
   * @type {string}
   */
  output;
  /**
   * @readonly
   * @type {ManaTemplate}
   */
  template;
  /**
   * @readonly
   * @type {ManaToken[]}
   */
  tokens;

  /**
   * @param {ManaTemplate} template
   */
  constructor(template) {
    this.template = template;

    const tokens = this.template.tokenize();
    const assembly = this.template.assemble(tokens);
    const func = this.template.compile(assembly);

    this.tokens = tokens;
    this.assembly = assembly;
    this.function = func;
    this.output = func();
  }
}
