/**
 * @import { ManaAssembly, ManaRenderFunction, ManaToken, ManaPosition, ManaTemplateOptions, ManaTokenizerOptions, ManaSectionPlaceholder } from '#~';
 * @import { ManaCache, ManaDirective, ManaEngine } from '#mana';
 */

import { getLine, getPosition } from '#internal/mana.js';
import { ManaView } from '#mana';

export default class ManaTemplate {
  /**
   * @readonly
   * @type {Record<string, *>}
   */
  data;
  /**
   * @readonly
   * @type {Record<string, string[][]>}
   */
  inserts;
  /**
   * @readonly
   * @type {Record<string, (string | ManaSectionPlaceholder)[][]>}
   */
  sections;

  /**
   * @private
   * @readonly
   * @type {ManaCache}
   */
  _cache;
  /**
   * @private
   * @readonly
   * @type {ManaEngine}
   */
  _engine;
  /**
   * @private
   * @readonly
   * @type {string[]}
   */
  _tracks;
  /**
   * @private
   * @type {ManaView | undefined}
   */
  _view;

  /**
   * @readonly
   * @type {string}
   */
  get hash() {
    return this._cache.hash;
  }

  /**
   * @readonly
   * @type {string?}
   */
  get name() {
    return this._cache.name;
  }

  /**
   * @readonly
   * @type {string}
   */
  get path() {
    return this._cache.path;
  }

  /**
   * @readonly
   * @type {string}
   */
  get source() {
    return this._cache.source;
  }

  /**
   * @param {ManaEngine} engine
   * @param {ManaCache} cache
   * @param {ManaTemplateOptions} [options = {}]
   */
  constructor(engine, cache, options = {}) {
    let { data = {}, sections = {}, inserts = {}, tracks = [] } = options;

    this._engine = engine;
    this._cache = cache;

    this.data = data;
    this.sections = sections;
    this.inserts = inserts;
    this._tracks = tracks;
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
    return this._cache.assemble(.../** @type {Parameters<ManaCache['assemble']>} */ ([this, target]));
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
    return this._cache.compile(.../** @type {Parameters<ManaCache['compile']>} */ ([this, target]));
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
    return this._cache.tokenize(this, start, options);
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

    for (const key in this.data) {
      if (!Object.hasOwn(data, key))
        data[key] = this.data[key];
    }

    if (this.name)
      tracks.push(this.name);

    if (!raw && tracks.includes(source))
      throw new Error(`Circular template joint detected: ${tracks.join(' → ')} → ${source}`);

    return this._engine.template(source, { data, sections, inserts, tracks, raw }).render().output;
  }
}
