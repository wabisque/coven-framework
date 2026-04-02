/**
 * @import { ManaTemplateOptions } from '#~';
 * @import { ManaDirective } from '#mana';
 */

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ManaTemplate } from '#mana';

export default class ManaEngine {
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
   * @readonly
   * @type {Record<string, *>}
   */
  get dependencies() {
    return { ...this._dependencies };
  }

  /**
   * @readonly
   * @type {ManaDirective[]}
   */
  get directives() {
    return [...this._directives];
  }

  /**
   * @param {string} path
   */
  constructor(path) {
    this._path = path;

    this._directives = [];
    this._dependencies = {};
  }

  /**
   * @param {ManaDirective[]} directives
   * @returns {void}
   */
  extend(...directives) {
    if (!directives.length)
      throw new TypeError('extend() requires at least one directive.');

    for (const directive of directives) {
      if (!this._directives.includes(directive))
        this._directives.push(directive);
    }
  }

  /**
   * @overload
   * @param {Record<string, *>} dependency
   * @returns {void}
   * 
   * @overload
   * @param {string} name
   * @param {*} value
   * @returns {void}
   * 
   * @param {*[]} args
   * @returns {void}
   */
  provide(...args) {
    if (typeof args[0] == 'object') {
      if (!Object.keys(args[0]).length)
        throw new TypeError('provide() requires at least one dependency.');

      for (const name in args[0]) {
        if (!/^[A-Za-z_$][A-Za-z\d_$]*$/.test(name))
          throw new TypeError(`Invalid dependency name "${name}". Dependency names must be valid JavaScript identifiers (letters, numbers, $, _).`);

        this._dependencies[name] = args[0][name];
      }
    } else
      this._dependencies[args[0]] = args[1];
  }

  /**
   * @param {string} name
   * @returns {URL}
   */
  resolve(name) {
    if (!/^[A-Za-z-_$\d\s]+(\.[A-Za-z-_$\d\s]+)*$/.test(name))
      throw new TypeError(`Invalid view path "${name}". View paths must contain only letters, numbers, dots, hyphens, and underscores.`);

    const url = new URL(join(this._path, name.split('.').join('/') + '.mana'));

    if (!existsSync(url))
      throw new Error(`View "${name}" not found. Expected file at: ${url.pathname}`);

    return url;
  }

  /**
   * @param {string} source
   * @param {ManaTemplateOptions} [options]
   * @returns {ManaTemplate}
   */
  template(source, options = undefined) {
    return new ManaTemplate(this, source, options);
  }

  /**
   * @param {ManaDirective} directive
   * @returns {boolean}
   */
  uses(directive) {
    return this._directives.includes(directive);
  }
}
