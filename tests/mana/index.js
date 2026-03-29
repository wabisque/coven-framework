import { ManaBlockDirective } from '#~';
import { stringify } from '#internal/mana.js';
import {
  ManaEscapeDirective,
  ManaEngine,
  ManaExpressionDirective,
  ManaPhraseDirective,
  ManaIncludeDirective,
} from '#mana';
import { encodeHtmlEntities } from '#util';

const engine = new ManaEngine(new URL('views/', import.meta.url).href);

engine.extend(
  // ESCAPE
  new ManaEscapeDirective({ priority: -1 }),
  // EXPRESSION
  new ManaExpressionDirective('{{--', '--}}', { priority: -1, mute: true }),
  new ManaExpressionDirective('{{', '}}', { priority: -1, sanitizer: encodeHtmlEntities }),
  new ManaExpressionDirective('{!!', '!!}'),
  // PHRASE
  new ManaPhraseDirective('break', { priority: -1 }),
  new ManaPhraseDirective('continue', { priority: -1 }),
  // BLOCK
  new ManaBlockDirective('if', {
    priority: -1,
    directives: [
      new ManaBlockDirective('elseif', { priority: -1, format: '{h:else if}{p}' }),
      new ManaBlockDirective('else', { priority: -1, format: '{h}' }),
    ],
  }),
  new ManaBlockDirective('switch', {
    priority: -1,
    format: '{l}{h}{p}',
    embedded: true,
    directives: [
      new ManaBlockDirective('case', { priority: -1, format: '{h}{p^}{c}' }),
      new ManaBlockDirective('default', { priority: -1, format: '{h}{c}' }),
    ],
  }),
  new ManaBlockDirective('for', { priority: -1, format: '{l}{h}{p}' }),
  new ManaBlockDirective('while', { priority: -1, format: '{l}{h}{p}' }),
  new ManaBlockDirective('dowhile', { priority: -1, format: '{l}{h:do}|{t:while}{p}' }),
  // INCLUDE
  new ManaIncludeDirective({ priority: -1 }),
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

const template = engine.template('test', { data });
const view = template.render();

console.log(view.output);
