/**
 * @import { ManaAssembly, ManaBlockToken, ManaRenderFunction, ManaToken, ManaTokenPosition } from '#~';
 * @import { ManaBlockDirective, ManaDirective, ManaEngine } from '#mana';
 */

import { readFileSync } from 'node:fs';
import { ManaAssembler, ManaCompiler, ManaTokenizer, ManaView } from '#mana';

export default class ManaTemplate {
  /**
   * @readonly
   * @type {Record<string, *>}
   */
  data;
  /**
   * @readonly
   * @type {string?}
   */
  name;
  /**
   * @readonly
   * @type {string}
   */
  source;

  /**
   * @private
   * @readonly
   * @type {ManaEngine}
   */
  _engine;
  /**
   * @private
   * @readonly
   * @type {URL | undefined}
   */
  _url;
  /**
   * @private
   * @type {ManaView | undefined}
   */
  _view;

  /**
   * @readonly
   * @type {string?}
   */
  get path() {
    return this._url?.href ?? null;
  }

  /**
   * @overload
   * @param {ManaEngine} engine
   * @param {string} name
   * @param {Record<string, *>} [data = {}]
   * @returns {ManaTemplate}
   * 
   * @overload
   * @param {ManaEngine} engine
   * @param {string} source
   * @param {true} raw
   * @returns {ManaTemplate}
   * 
   * @overload
   * @param {ManaEngine} engine
   * @param {string} source
   * @param {Record<string, *> | undefined} data
   * @param {true} raw
   * @returns {ManaTemplate}
   * 
   * @param {ManaEngine} engine
   * @param {string} target
   * @param {Record<string, *> | true} [data]
   * @param {boolean} [raw] 
   */
  constructor(engine, target, data = {}, raw = false) {
    this._engine = engine;
    this.name = raw || data === true ? null : target;
    this.data = data === true ? {} : data;

    if (this.name) {
      this._url = this._engine.resolve(this.name);
      this.source = readFileSync(this._url, 'utf-8');
    } else
      this.source = target;
  }

  /** 
   * @overload
   * @param {ManaToken[]} tokens
   * @returns {ManaAssembly}
   * 
   * @overload
   * @param {number} [start]
   * @returns {ManaAssembly}
   * 
   * @param {number | ManaToken[]} [target]
   * @returns {ManaAssembly}
   */
  assemble(target = undefined) {
    return new ManaAssembler(this, Array.isArray(target) ? target : this.tokenize(target)).assemble();
  }

  /** 
   * @overload
   * @param {ManaAssembly} assembly
   * @returns {ManaRenderFunction}
   * 
   * @overload
   * @param {number} [start]
   * @returns {ManaRenderFunction}
   * 
   * @param {number | ManaAssembly} [target]
   * @returns {ManaRenderFunction}
   */
  compile(target = undefined) {
    return new ManaCompiler(this, typeof target == 'object' && target ? target : this.assemble(target), this.data).compile();
  }

  /**
   * @param {Record<string, *>} state
   * @returns {Record<string, *>}
   */
  inject(state) {
    return { ...this._engine.dependencies, ...state };
  }

  /**
   * @param {number} index
   * @returns {ManaTokenPosition}
   */
  position(index) {
    if (index < 0 || index >= this.source.length)
      throw new RangeError(`Index ${index} is out of range. Template source has ${this.source.length} characters.`);

    index |= 0;

    const lines = this.source.slice(0, index).split(/\n|\r|\r\n/);

    return {
      index,
      line: lines.length,
      column: (lines.at(-1)?.length ?? 0) + 1,
    };
  }

  /**
   * @returns {ManaView}
   */
  render() {
    return this._view ??= new ManaView(this);
  }

  /**
   * @param {number} [start = 0]
   * @param {RegExp?} [breakpoint = null]
   * @param {ManaBlockDirective[]} [scope]
   * @param {boolean} [bail = false]
   */
  tokenize(start = 0, breakpoint = null, scope = undefined, bail = false) {
    return new ManaTokenizer(this, start, breakpoint, scope, bail).tokenize();
  }

  /**
   * @param {number} index
   * @param {RegExp?} [breakpoint]
   * @param {ManaBlockDirective[]} [scope]
   * @returns {ManaToken?}
   */
  sample(index, breakpoint = undefined, scope = undefined) {
    const token = !!scope ? this._escavate(index, scope, breakpoint) : null;

    return token ?? this._escavate(index);
  }

  /**
   * @overload
   * @param {number} index
   * @returns {ManaToken?}
   * 
   * @overload
   * @param {number} index
   * @param {ManaBlockDirective[]} scope
   * @param {RegExp?} [breakpoint]
   * @returns {ManaBlockToken?}
   * 
   * @param {number} index
   * @param {ManaBlockDirective[]} [scope]
   * @param {RegExp?} [breakpoint]
   * @returns {ManaToken?}
   */
  _escavate(index, scope = undefined, breakpoint = undefined) {
    const scoped = !!scope;

    return (scope ?? this._engine.directives).reduce((carry, directive) => {
      const priority = carry?.priority ?? 0;
      const specificity = carry && 'tab' in carry ? carry.tab.length : 0;
      const check = directive.test(this, index)
        && ((priority >= 0 && (directive.priority > priority || directive.priority < 0))
          || (directive.priority == priority && directive.tab.length > specificity));

      if (check) {
        const token = directive.engage(this, index, scoped ? breakpoint : null, scope);

        if (token) {
          if (token.type === 'BLOCK')
            token.scoped = scoped;

          return token;
        }
      }

      return carry;
    }, /** @type {ManaToken?} */(null));
  }
}
