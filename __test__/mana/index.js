import { readFile } from 'node:fs/promises';

import ManaCompiler from '#mana/ManaCompiler.js';
import ManaDirective from '#mana/ManaDirective.js';
import ManaManager from '#mana/ManaManager.js';
import { encodeHtmlEntities, toString } from '#util/helpers.js';

const manager = new ManaManager();

manager.extend(
  new ManaDirective('{{--', '--}}', undefined, true),
  new ManaDirective('{{', '}}', encodeHtmlEntities),
  new ManaDirective('{!!', '!!}'),
);

manager.provide({
  $convert: value => toString(value),
  $escape: value => encodeHtmlEntities(value),
  $sanitize: value => encodeHtmlEntities(toString(value)),
});

const compiler = new ManaCompiler(manager);

const template = await readFile(new URL(import.meta.resolve('./test.mana.html')), 'utf-8');
const data = {
  title: 'My Mana Document',
  message: 'Hello World!',
};

const html = await compiler.render(template, data);

console.log(html);