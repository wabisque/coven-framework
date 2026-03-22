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

  new ManaPhraseDirective('break', -1),
  new ManaPhraseDirective('continue', -1),

  new ManaBlockDirective(
    'if',
    -1,
    undefined,
    undefined,
    [
      new ManaBlockDirective('elseif', -1, '{h:else if}{p}'),
      new ManaBlockDirective('else', -1, '{h}'),
    ],
  ),
  new ManaBlockDirective(
    'switch',
    -1,
    '{l}{h}{p}',
    true,
    [
      new ManaBlockDirective('case', -1, '{h}{p^}{c}'),
      new ManaBlockDirective('default', -1, '{h}{c}'),
    ],
  ),
  new ManaBlockDirective('for', -1, '{l}{h}{p}'),
  new ManaBlockDirective('while', -1, '{l}{h}{p}'),
  new ManaBlockDirective('dowhile', -1, '{l}{h:do}|{t:while}{p}'),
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
