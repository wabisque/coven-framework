/**
 * @import { ManaAssembly, ManaRenderFunction, ManaToken, ManaPosition, ManaTemplateOptions, ManaTokenizerOptions, ManaSectionGenerator } from '#~';
 * @import { ManaDirective, ManaEngine } from '#mana';
 */

import { readFileSync } from 'node:fs';
import { generateUid, getLine, getPosition } from '#internal/mana.js';
import { ManaAssembler, ManaCompiler, ManaTokenizer, ManaView } from '#mana';

export default class ManaTemplate {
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
   * @readonly
   * @type {string}
   */
  uid;

  /**
   * @private
   * @readonly
   * @type {Record<string, *>}
   */
  _data;
  /**
   * @private
   * @readonly
   * @type {ManaEngine}
   */
  _engine;
  /**
   * @private
   * @readonly
   * @type {Record<string, string[][]>}
   */
  _inserts;
  /**
   * @private
   * @readonly
   * @type {Record<string, ManaSectionGenerator[]>}
   */
  _sections;
  /**
   * @private
   * @readonly
   * @type {string[]}
   */
  _tracks;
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
   * @type {string}
   */
  get path() {
    return this._url?.href ?? `mana:${this.uid}`;
  }

  /**
   * @param {ManaEngine} engine
   * @param {string} source
   * @param {ManaTemplateOptions} [options = {}]
   */
  constructor(engine, source, options = {}) {
    let { data = {}, sections = {}, inserts = {}, tracks = [], raw = false } = options;

    this._engine = engine;
    this.name = raw ? null : source;
    this._data = data;
    this._sections = sections;
    this._inserts = inserts;
    this._tracks = tracks;

    if (this.name) {
      this._url = this._engine.resolve(this.name);
      this.source = readFileSync(this._url, 'utf-8');
    } else
      this.source = source;

    this.uid = generateUid();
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
    return new ManaAssembler(this, Array.isArray(target) ? target : this.tokenize(target), { sections: this._sections, inserts: this._inserts }).assemble();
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
    return new ManaCompiler(this, typeof target == 'object' && target ? target : this.assemble(target), this._data).compile();
  }

  /**
   * @param {string} source
   * @param {Pick<ManaTemplateOptions, 'sections' | 'inserts' | 'raw'>} [options = {}]
   */
  extend(source, options = {}) {
    let { sections, inserts, raw } = options;

    return this._join(source, { sections, inserts, raw });
  }

  /**
   * @param {string} source
   * @param {Pick<ManaTemplateOptions, 'data' | 'raw'>} [options = {}]
   */
  include(source, options = {}) {
    let { data, raw } = options;

    return this._join(source, { data, raw });
  }

  /**
   * @param {Record<string, *>} [state]
   * @returns {Record<string, *>}
   */
  inject(state = undefined) {
    return { ...this._engine.dependencies, ...state };
  }

  /**
   * @param {number} number
   * @returns {string}
   */
  line(number) {
    return getLine(this.source, number)
  }

  /**
   * @param {number} index
   * @returns {ManaPosition}
   */
  position(index) {
    return getPosition(this.source, index);
  }

  /**
   * @returns {ManaView}
   */
  render() {
    return this._view ??= new ManaView(this);
  }

  /**
   * @param {number} index
   * @param {Pick<ManaTokenizerOptions,  'scope' | 'breakpoint' | 'fallback' | 'ignore'>} [options = {}]
   * @returns {ManaToken?}
   */
  sample(index, options = {}) {
    let { scope, breakpoint, fallback = breakpoint, ignore } = options;

    return this._escavate(index, { scope, breakpoint, fallback, ignore });
  }

  /**
   * @param {number} [start = 0]
   * @param {ManaTokenizerOptions} [options]
   */
  tokenize(start = 0, options = undefined) {
    return new ManaTokenizer(this, start, options).tokenize();
  }

  /**
   * @param {ManaDirective} directive
   * @returns {boolean}
   */
  uses(directive) {
    return this._engine.uses(directive);
  }

  /**
   * @param {number} index
   * @param {ManaTokenizerOptions} [options = {}]
   * @returns {ManaToken?}
   */
  _escavate(index, options = {}) {
    let { breakpoint, fallback = breakpoint, scope, ignore, bail = !scope } = options;
    const scoped = !bail && !!scope;
    const stack = (bail ? null : scope) ?? [this._engine.directives];
    let result = /** @type {ManaToken?} */ (null);

    for (const directives of stack) {
      for (const directive of directives) {
        const priority = result?.priority ?? 0;
        const specificity = result && 'tab' in result ? result.tab.length : 0;
        const check = directive.test(this, index)
          && ((priority >= 0 && (directive.priority > priority || directive.priority == -1))
            || (directive.priority == priority && directive.tab.length > specificity));

        if (check) {
          const token = directive.engage(this, index, { breakpoint: scoped ? breakpoint : undefined, fallback, scope, ignore });

          if (token) {
            if (token.type == 'BLOCK')
              token.scoped = scoped;

            result = token;
          }
        }
      }

      if (result)
        break;
    }

    if (!bail)
      result ??= this._escavate(index, { breakpoint, scope, ignore, bail: true });

    return result;
  }

  /**
   * @param {string} source
   * @param {Pick<ManaTemplateOptions, 'data' | 'sections' | 'inserts' | 'raw'>} [options = {}]
   */
  _join(source, options = {}) {
    let { data = {}, sections = {}, inserts = {}, raw } = options;
    let tracks = [...this._tracks];

    for (const key in this._data) {
      if (!Object.hasOwn(data, key))
        data[key] = this._data[key];
    }

    if (this.name)
      tracks.push(this.name);

    if (!raw && tracks.includes(source))
      throw new Error(`Circular template joint detected: ${tracks.join(' → ')} → ${source}`);

    return this._engine.template(source, { data, sections, inserts, tracks, raw }).render().output;
  }
}
