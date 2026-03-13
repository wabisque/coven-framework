/**
 * @import { ManaAssembly, ManaRenderFunction, ManaToken } from '#~';
 * @import { ManaBlockDirective, ManaDirective } from '#mana';
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { ManaAssembler, ManaCompiler, ManaTokenizer, ManaView } from "#mana";

export default class ManaEngine {
  /**
   * @readonly
   * @type {number}
   */
  maxTimeout;

  /**
   * @private
   * @readonly
   * @type {Record<string, *>}
   */
  _dependencies;
  /**
   * @private
   * @readonly
   * @type {ManaDirective[]}
   */
  _directives;
  /**
   * @private
   * @readonly
   * @type {string}
   */
  _path;

  /**
   * @param {string} path
   * @param {number} maxTimeout
   */
  constructor(path, maxTimeout = 2000) {
    this._path = path;
    this.maxTimeout = maxTimeout;

    this._directives = [];
    this._dependencies = {};
  }

  /**
   * @overload
   * @param {string} template
   * @returns {ManaAssembly}
   *
   * @overload
   * @param {ManaToken[]} tokens
   * @returns {ManaAssembly}
   *
   * @param {string|ManaToken[]} source
   * @returns {ManaAssembly}
   */
  assemble(source) {
    const tokens = Array.isArray(source) ? source : this.tokenize(source);

    return new ManaAssembler(this, tokens).assemble();
  }

  /**
   * @overload
   * @param {string} template
   * @param {Record<string, *>} [data = {}]
   * @returns {ManaRenderFunction}
   *
   * @overload
   * @param {ManaAssembly} assembly
   * @param {Record<string, *>} [data = {}]
   * @returns {ManaRenderFunction}
   *
   * @param {string|ManaAssembly} source
   * @param {Record<string, *>} [data = {}]
   * @returns {ManaRenderFunction}
   */
  compile(source, data = {}) {
    const assembly = typeof source == "object" ? source : this.assemble(source);

    return new ManaCompiler(this, assembly, data).compile();
  }

  /**
   * @param {[directive: ManaDirective, ...others: ManaDirective[]]} directives
   */
  extend(...directives) {
    this._directives.push(...directives);
  }

  /**
   * @param {Record<string, *>} data
   * @returns {Record<string, *>}
   */
  inject(data) {
    for (const key in this._dependencies) data[key] ??= this._dependencies[key];

    return data;
  }

  /**
   * @param {string} path
   * @returns {string}
   */
  load(path) {
    if (!/^[A-Za-z-_$\d\s]+(\.[A-Za-z-_$\d\s]+)*$/.test(path))
      throw new Error(`Invalid view path "${path}".`);

    return readFileSync(
      new URL(join(this._path, path.split(".").join("/") + ".mana")),
      "utf8",
    );
  }

  /**
   * @param {Record<string, *>} dependencies
   * @returns {void}
   */
  provide(dependencies) {
    if (!Object.keys(dependencies).length)
      throw new Error("Empty dependencies object.");

    for (const name in dependencies) {
      if (!/^[A-Za-z_$][A-Za-z\d_$]*$/.test(name))
        throw new Error(`Invalid dependency name "${name}".`);

      this._dependencies[name] = dependencies[name];
    }
  }

  /**
   * @overload
   * @param {string} path
   * @param {Record<string, *>} [data = {}]
   * @returns {Promise<string>}
   *
   * @overload
   * @param {string} template
   * @param {true} raw
   * @returns {Promise<string>}
   *
   * @overload
   * @param {string} template
   * @param {Record<string, *> | undefined} data
   * @param {true} raw
   * @returns {Promise<string>}
   *
   * @param {string} source
   * @param {Record<string, *> | true} [data = {}]
   * @param {boolean} [raw = false]
   * @returns {Promise<string>}
   */
  async render(source, data = undefined, raw = false) {
    const ambiguous = data === true;
    const view = await (ambiguous || raw
      ? this.view(source, ambiguous ? undefined : data, true)
      : this.view(source, data));

    return view.html;
  }

  /**
   * @param {string} template
   * @param {RegExp?} [breakpoint]
   * @param {[directive: ManaBlockDirective, ...others: ManaBlockDirective[]]} [scope]
   * @param {boolean} [bail]
   * @return {ManaToken[]}
   */
  tokenize(
    template,
    breakpoint = undefined,
    scope = undefined,
    bail = undefined,
  ) {
    return new ManaTokenizer(
      this,
      template,
      breakpoint,
      scope,
      bail,
    ).tokenize();
  }

  /**
   * @param {string} source
   * @param {number} index
   * @param {RegExp?} [breakpoint]
   * @param {[directive: ManaBlockDirective, ...others: ManaBlockDirective[]]} [scope]
   * @returns {ManaToken?}
   */
  try(source, index, breakpoint = undefined, scope = undefined) {
    return (
      this._resolve(source, index, breakpoint, scope) ??
      this._resolve(source, index, breakpoint)
    );
  }

  /**
   * @overload
   * @param {string} path
   * @param {Record<string, *>} [data = {}]
   * @returns {Promise<ManaView>}
   *
   * @overload
   * @param {string} template
   * @param {true} raw
   * @returns {Promise<ManaView>}
   *
   * @overload
   * @param {string} template
   * @param {Record<string, *> | undefined} data
   * @param {true} raw
   * @returns {Promise<ManaView>}
   *
   * @param {string} source
   * @param {Record<string, *> | true} [data = {}]
   * @param {boolean} [raw = false]
   * @returns {Promise<ManaView>}
   */
  async view(source, data = {}, raw = false) {
    let view;

    if (data === true || raw)
      view = new ManaView(this, source, data === true ? {} : data, true);
    else view = new ManaView(this, source, data);

    await view.init();

    return view;
  }

  /**
   * @param {string} source
   * @param {number} index
   * @param {RegExp?} [breakpoint]
   * @param {ManaDirective[]} [scope]
   * @returns {ManaToken?}
   */
  _resolve(source, index, breakpoint, scope = this._directives) {
    const scoped = scope != this._directives;
    const token = scope.reduce((carry, directive) => {
      const priority = carry?.priority ?? 0;
      const specificity = carry && "tab" in carry ? carry.tab.length : 0;
      const check =
        directive.test(source, index) &&
        ((priority >= 0 &&
          (directive.priority > priority || directive.priority < 0)) ||
          (directive.priority == priority &&
            directive.tab.length > specificity));

      if (check) {
        const token = directive.engage(
          this,
          source,
          index,
          scoped ? breakpoint : null,
          scoped
            ? /** @type {[ManaBlockDirective, ...ManaBlockDirective[]]} */ (
                scope
              )
            : undefined,
        );

        if (token) {
          if (token.type === "BLOCK") token.scoped = scoped;

          return token;
        }
      }

      return carry;
    }, /** @type {ManaToken?} */ (null));

    return token;
  }
}
