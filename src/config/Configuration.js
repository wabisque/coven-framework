/**
 * @import { Application } from '#core';
 */

import { readdirSync, lstatSync } from "node:fs";

import { DataBag } from "#util";

export default class Configuration {
  /**
   * @private
   * @readonly
   * @type {Application}
   */
  _app;
  /**
   * @private
   * @readonly
   * @type {DataBag}
   */
  _bag;
  /**
   * @private
   * @type {boolean}
   */
  _loaded;

  /**
   * @param {Application} app
   */
  constructor(app) {
    this._app = app;

    this._bag = new DataBag();
    this._loaded = false;
  }

  /**
   * @readonly
   * @returns {Record<string, *>}
   */
  all() {
    return this._bag.all;
  }

  /**
   * @param {[key: string, ...others: string[]]} keys
   * @returns {Record<string, *>}
   */
  except(...keys) {
    return this._bag.except(...keys);
  }

  /**
   * @param {string} key
   * @param {*} [fallback]
   * @returns {*}
   */
  get(key, fallback = undefined) {
    return this._bag.get(key, fallback);
  }

  /**
   * @param {string} key
   * @returns {boolean}
   */
  has(key) {
    return this._bag.has(key);
  }

  /**
   * @returns {Promise<void>}
   */
  async load() {
    if (this._loaded) throw new Error("Configuration already loaded.");

    const url = new URL(this._app.configPath);

    await Promise.all(
      readdirSync(url).map(async (file) => {
        if (!file.endsWith(".js")) return;

        const fileUrl = new URL(file, url);

        if (!lstatSync(fileUrl).isFile()) return;

        const { default: value } = await import(fileUrl.href);

        this._bag.set(file.slice(0, -3), value);
      }),
    );

    this._loaded = true;
  }

  /**
   * @param {[key: string, ...others: string[]]} keys
   * @returns {Record<string, *>}
   */
  only(...keys) {
    return this._bag.only(...keys);
  }
}
