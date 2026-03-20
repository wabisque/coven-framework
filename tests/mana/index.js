import { inspect } from 'node:util';
import { ManaBlockDirective } from '#~';
import { stringify } from '#internal/mana.js';
import {
  ManaEscapeDirective,
  ManaEngine,
  ManaExpressionDirective,
  ManaPhraseDirective,
} from '#mana';
import { encodeHtmlEntities } from '#util';

const engine = new ManaEngine(new URL('views/', import.meta.url).href);

engine.extend(
  new ManaEscapeDirective(undefined, -1),

  new ManaExpressionDirective('{{--', '--}}', -1, undefined, true),
  new ManaExpressionDirective('{{', '}}', -1, encodeHtmlEntities),
  new ManaExpressionDirective('{!!', '!!}'),

  new ManaPhraseDirective('break', -1, true),
  new ManaPhraseDirective('continue', -1, true),

  new ManaBlockDirective(
    'if',
    -1,
    true,
    undefined,
    undefined,
    undefined,
    undefined,
    [
      new ManaBlockDirective(
        'elseif',
        -1,
        true,
        undefined,
        undefined,
        (params) => `else if ${params} {`,
      ),
      new ManaBlockDirective('else', -1, false),
    ],
  ),
  new ManaBlockDirective('switch', -1, true, true, true, undefined, undefined, [
    new ManaBlockDirective(
      'case',
      -1,
      true,
      undefined,
      undefined,
      (params) => `case ${params}: {`,
    ),
    new ManaBlockDirective(
      'default',
      -1,
      undefined,
      undefined,
      undefined,
      () => 'default: {',
    ),
  ]),
  new ManaBlockDirective('for', -1, true, undefined, true),
  new ManaBlockDirective('while', -1, true, undefined, true),
  new ManaBlockDirective(
    'dowhile',
    -1,
    true,
    undefined,
    true,
    () => `do {`,
    (params) => `} while ${params};`,
  ),
);
engine.provide({
  $convert: (value) => stringify(value),
  $escape: (value) => encodeHtmlEntities(value),
  $sanitize: (value) => encodeHtmlEntities(stringify(value)),
});

const data = {
  title: 'My Mana Document',
  message: 'Hello World!',
};

const template = engine.template('test', data);
const view = template.render();

console.log(view.output);
console.log(inspect(view.tokens, true, 4, true));
