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

    this.tokens = this.template.tokenize();
    this.assembly = this.template.assemble();
    this.function = this.template.compile();
    this.output = this.function({
      data: this.template.data,
      sections: this.template.sections,
      inserts: this.template.inserts
    });
  }

  /**
   * @returns {string}
   */
  toString() {
    return this.output;
  }
}
