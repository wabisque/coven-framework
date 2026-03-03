import { readFile } from 'node:fs/promises';

import ManaCompiler from '#mana/ManaCompiler.js';
import ManaEscapeDirective from '#mana/ManaEscapeDirective.js';
import ManaExpressionDirective from '#mana/ManaExpressionDirective.js';
import ManaManager from '#mana/ManaManager.js';
import { encodeHtmlEntities, toString } from '#util/helpers.js';

const manager = new ManaManager();

manager.extend(
  new ManaEscapeDirective(undefined, -1),
  new ManaExpressionDirective('{{--', '--}}', undefined, undefined, true),
  new ManaExpressionDirective('{{', '}}', encodeHtmlEntities),
  new ManaExpressionDirective('{!!', '!!}'),
);

manager.provide({
  $convert: value => toString(value),
  $escape: value => encodeHtmlEntities(value),
  $sanitize: value => encodeHtmlEntities(toString(value)),
});

const compiler = new ManaCompiler(manager);

const template = await readFile(new URL(import.meta.resolve('./test.mana')), 'utf-8');
const data = {
  title: 'My Mana Document',
  message: 'Hello World!',
};

// console.log(compiler.tokenize(template));
// console.log('='.repeat(50));

const html = await compiler.render(template, data);

console.log(manager);

console.log(html);