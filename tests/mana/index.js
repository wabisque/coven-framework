import { readFile } from 'node:fs/promises';

import { ManaBlockDirective } from '#~';
import { ManaEscapeDirective, ManaEngine, ManaExpressionDirective } from '#mana';
import { encodeHtmlEntities, toString } from '#util';

const engine = new ManaEngine;

engine.extend(
  new ManaEscapeDirective(undefined, -1),
  new ManaExpressionDirective('{{--', '--}}', undefined, undefined, true),
  new ManaExpressionDirective('{{', '}}', undefined, encodeHtmlEntities),
  new ManaExpressionDirective('{!!', '!!}'),
  new ManaBlockDirective('if', true),
);
engine.provide({
  $convert: value => toString(value),
  $escape: value => encodeHtmlEntities(value),
  $sanitize: value => encodeHtmlEntities(toString(value)),
});

const template = await readFile(new URL(import.meta.resolve('./test.mana')), 'utf-8');
const data = {
  title: 'My Mana Document',
  message: 'Hello World!',
};

const html = await engine.render(template, data);

console.log(engine.assemble(template))
console.log(html);
