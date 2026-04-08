/**
 * @import { StatsListener } from 'node:fs';
 * @import { ManaAssembly, ManaRenderFunction, ManaTemplateOptions, ManaToken, ManaTokenizerOptions } from '#~';
 * @import { ManaCacheManager, ManaTemplate } from '#mana';
 */

import { existsSync, lstatSync, readFileSync, unwatchFile, watchFile, writeFileSync } from 'node:fs';
import { generateHash } from '#internal/mana.js';
import { ManaAssembler, ManaCompiler, ManaTokenizer } from '#mana';

export default class ManaCache {
  /**
   * @readonly
   * @type {string}
   */
  handle;
  /**
   * @readonly
   * @type {string}
   */
  hash;
  /**
   * @readonly
   * @type {string}
   */
  location;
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
   * @type {number}
   */
  _marker;
  /**
   * @private
   * @type {number}
   */
  _mtime;
  /**
   * @private
   * @readonly
   * @type {URL}
   */
  _pointer;
  /**
   * @private
   * @readonly
   * @type {StatsListener}
   */
  _pointerWatcher;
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
   * @readonly
   * @type {URL}
   */
  _url;
  /**
   * @private
   * @readonly
   * @type {StatsListener}
   */
  _urlWatcher;

  /**
   * @readonly
   * @type {string}
   */
  get source() {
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
    this.handle = `${this.hash}${this.raw ? '_raw' : ''}`;
    this.location = this._manager.resolve(this.handle);
    this.path = this.name ? this._manager.engine.resolve(this.name) : `mana:${this.hash}`;

    this._source = this.raw ? source : '';
    this._mtime = 0;

    this._url = new URL(this.path);
    this._pointer = new URL(this.location);

    this._marker = 0;

    this._urlWatcher = stats => {
      const mtime = stats.mtime.valueOf();

      if (mtime != this._mtime)
        this._hydrate();

      this._mtime = mtime;
    };
    this._pointerWatcher = stats => {
      const mtime = stats.mtime.valueOf();

      if (mtime != this._marker)
        this._load();

      this._marker = mtime;
    };

    this._load();
    this._hydrate();

    watchFile(this._url, this._urlWatcher);
    watchFile(this._pointer, this._pointerWatcher);

    process.on('exit', () => {
      unwatchFile(this._url, this._urlWatcher);
      unwatchFile(this._pointer, this._pointerWatcher);
    });
  }

  /** 
   * @overload
   * @param {ManaTemplate} template
   * @param {ManaToken[]} tokens
   * @returns {ManaAssembly}
   * 
   * @overload
   * @param {ManaTemplate} template
   * @param {number} [start]
   * @returns {ManaAssembly}
   * 
   * @param {ManaTemplate} template
   * @param {number | ManaToken[]} [target]
   * @returns {ManaAssembly}
   */
  assemble(template, target = undefined) {
    if (!this._assembly) {
      this._assembly = new ManaAssembler(template, Array.isArray(target) ? target : this.tokenize(template, target)).assemble();

      this._save();
    }

    return this._assembly;
  }

  /** 
     * @overload
     * @param {ManaTemplate} template
     * @param {ManaAssembly} assembly
     * @returns {ManaRenderFunction}
     * 
     * @overload
     * @param {ManaTemplate} template
     * @param {number} [start]
     * @returns {ManaRenderFunction}
     * 
     * @param {ManaTemplate} template
     * @param {number | ManaAssembly} [target]
     * @returns {ManaRenderFunction}
     */
  compile(template, target = undefined) {
    return this._renderer ??= new ManaCompiler(template, typeof target == 'object' && target ? target : this.assemble(template, target)).compile();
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
   * @param {number} [start = 0]
   * @param {ManaTokenizerOptions} [options = {}]
   * @returns {ManaToken[]}
   */
  tokenize(template, start = 0, options = {}) {
    return new ManaTokenizer(template, start, options).tokenize();
  }

  /**
   * @returns {void}
   */
  _hydrate() {
    if (this.raw)
      return;

    this._refresh();
  }

  /**
   * @returns {void}
   */
  _load() {
    if (existsSync(this._pointer)) {
      const marker = lstatSync(this._pointer).mtime.valueOf();

      if (marker != this._marker)
        return;

      const data = JSON.parse(readFileSync(this._pointer, { encoding: 'utf8' }));

      if (!this.raw) {
        this._mtime = data.mtime;
        this._source = data.source;
      }

      this._marker = marker;
      this._assembly = data.assembly;
    }
  }

  /**
   * @returns {void}
   */
  _refresh() {
    if (this.raw)
      return;

    const source = readFileSync(this._url, 'utf8');

    if (source != this._source) {
      this._source = source;
      this._assembly = undefined;
      this._renderer = undefined;
    }

    this._save();
  }

  _save() {
    unwatchFile(this._pointer, this._pointerWatcher);
    writeFileSync(this._pointer, JSON.stringify({
      mtime: this._mtime,
      source: this._source,
      assembly: this._assembly,
    }));
    watchFile(this._pointer, this._pointerWatcher);
  }
}
