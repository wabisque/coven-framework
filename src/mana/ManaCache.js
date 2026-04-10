/**
 * @import { ManaAssembly, ManaRenderFunction, ManaTemplateOptions, ManaToken, ManaTokenizerOptions } from '#~';
 * @import { ManaCacheManager, ManaTemplate } from '#mana';
 */

import { readFileSync, unwatchFile, watchFile } from 'node:fs';
import { generateHash } from '#internal/mana.js';
import { ManaAssembler, ManaCompiler, ManaTokenizer } from '#mana';

export default class ManaCache {
  /**
   * @readonly
   * @type {string}
   */
  hash;
  /**
   * @readonly
   * @type {string?}
   */
  name;
  /**
   * @readonly
   * @type {string}
   */
  path;
  /**
   * @readonly
   * @type {boolean}
   */
  raw;

  /**
   * @private
   * @type {ManaAssembly | undefined}
   */
  _assembly;
  /**
   * @private
   * @readonly
   * @type {ManaCacheManager}
   */
  _manager;
  /**
   * @private
   * @type {ManaRenderFunction | undefined}
   */
  _renderer;
  /**
   * @private
   * @type {string}
   */
  _source;
  /**
   * @private
   * @type {boolean}
   */
  _stale;
  /**
   * @private
   * @readonly
   * @type {URL}
   */
  _url;

  /**
   * @readonly
   * @type {string}
   */
  get source() {
    this._refresh();

    return this._source;
  }

  /**
   * @param {ManaCacheManager} manager
   * @param {string} source
   * @param {ManaTemplateOptions} [options = {}]
   */
  constructor(manager, source, options = {}) {
    let { raw = false } = options;

    this._manager = manager;
    this.raw = raw;
    this.name = this.raw ? null : source;
    this.hash = generateHash(source);

    this.path = this.name ? this._manager.engine.resolve(this.name) : `mana:${this.hash}`;
    this._url = new URL(this.path);

    this._source = this.raw ? source : readFileSync(this._url, 'utf8');
    this._stale = false;

    if (!this.raw) {
      const watcher = () => this._stale = true;

      watchFile(this._url, { interval: 0 }, watcher);
      process.on('exit', () => unwatchFile(this._url, watcher));
    }
  }

  /** 
   * @param {ManaTemplate} template
   * @returns {ManaAssembly}
   */
  assemble(template) {
    this._refresh();

    return this._assembly ??= new ManaAssembler(template, this.tokenize(template)).assemble();
  }

  /** 
   * @param {ManaTemplate} template
   * @returns {ManaRenderFunction}
   */
  compile(template) {
    this._refresh();

    return this._renderer ??= new ManaCompiler(template, this.assemble(template)).compile();
  }

  /**
   * @param {string} source
   * @param {ManaTemplateOptions} [options]
   */
  test(source, options = undefined) {
    return this.raw == !!options?.raw && generateHash(source) == this.hash;
  }

  /**
   * @param {ManaTemplate} template
   * @param {number} [start]
   * @param {ManaTokenizerOptions} [options]
   * @returns {ManaToken[]}
   */
  tokenize(template, start = undefined, options = undefined) {
    return new ManaTokenizer(template, start, options).tokenize();
  }

  /**
   * @returns {void}
   */
  _refresh() {
    if (!this._stale || this.raw)
      return;

    const source = readFileSync(this._url, 'utf8');

    if (source != this._source) {
      this._source = source;

      this._assembly = undefined;
      this._renderer = undefined;
    }

    this._stale = false;
  }
}
