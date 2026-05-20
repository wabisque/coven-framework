import { lstatSync, readdirSync } from 'node:fs';
import { DataBag } from '@ighx/util';
import { type Application } from '#core';

export default class Configuration {
  private readonly app: Application;
  private readonly bag: DataBag;
  private loaded: boolean;

  get all(): Record<string, any> {
    return this.bag.all;
  }

  constructor(app: Application) {
    this.app = app;

    this.bag = new DataBag;
    this.loaded = false;
  }

  except(...keys: string[]): Record<string, any> {
    if (!keys.length)
      throw new TypeError('except() requires at least one key.');

    return this.bag.except(...keys);
  }

  get(key: string, fallback: any = null): any {
    return this.bag.get(key, fallback);
  }

  async load() {
    if (this.loaded)
      throw new Error('Configuration has already been loaded. load() can only be called once.');

    await Promise.all(readdirSync(new URL(this.app.configPath))
      .filter(name => /(^[^.]).*\.js$/.test(name))
      .map(name => ({ name: name.slice(0, -3), path: new URL(name, this.app.configPath) }))
      .filter(descriptor => lstatSync(descriptor.path).isFile())
      .map(async (descriptor) => this.bag.set(descriptor.name, (await import(descriptor.path.href)).default)));

    this.loaded = true;
  }

  only(...keys: string[]): Record<string, any> {
    if (!keys.length)
      throw new TypeError('only() requires at least one key.');

    return this.bag.only(...keys);
  }
}
