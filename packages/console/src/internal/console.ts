import type { Readable } from "node:stream";
import type { Application } from "@coven-js/foundation";
import type { CommandClass, Writable } from "#console";
import CommandError from "#console/CommandError";

// A signature as the kernel reads it (H12): the command's name, its arguments in order, and its options.
export interface CommandDefinition {
  readonly name: string;
  readonly arguments: readonly ArgumentDefinition[];
  readonly options: readonly OptionDefinition[];
}

export interface ArgumentDefinition {
  readonly name: string;
  readonly required: boolean;
  readonly list: boolean;
  readonly fallback: string | null;
  readonly description: string;
}

export interface OptionDefinition {
  readonly name: string;
  readonly shortcut: string | null;
  readonly mode: "flag" | "value" | "list";
  readonly fallback: string | null;
  readonly description: string;
}

// What a command is given as the kernel runs it: its app, what it was given, where it writes, and how to run
// another command.
export interface CommandState {
  readonly app: Application;
  readonly arguments: Readonly<Record<string, unknown>>;
  readonly options: Readonly<Record<string, unknown>>;
  readonly stdout: Writable;
  readonly stderr: Writable;
  readonly stdin: Readable;
  readonly ansi: boolean;
  readonly call: (name: string, argv: readonly string[]) => Promise<number>;
}

const states = new WeakMap<object, CommandState>();

export function setCommandState(command: object, state: CommandState) {
  states.set(command, state);
}

export function commandState(command: object): CommandState {
  const state = states.get(command);

  if(!state)
    throw new Error(`${command.constructor.name} isn't being run by the console kernel, so it has no input or app.`);

  return state;
}

// The commands the app's providers registered (registerCommands()).
const registered = new WeakMap<Application, CommandClass[]>();

export function addRegisteredCommands(app: Application, commands: readonly CommandClass[]) {
  registered.set(app, [...registered.get(app) ?? [], ...commands]);
}

export function registeredCommands(app: Application): readonly CommandClass[] {
  return registered.get(app) ?? [];
}

// Reads a signature, as Laravel's: the name, then each `{…}`.
export function parseSignature(signature: string): CommandDefinition {
  const name = /^\s*([^\s{]+)/.exec(signature)?.[1];

  if(!name)
    throw new Error(`The signature "${signature}" has no command name.`);

  const args: ArgumentDefinition[] = [];
  const options: OptionDefinition[] = [];

  for(const match of signature.matchAll(/\{\s*([^}]*?)\s*\}/g)) {
    const [definition = "", description = ""] = (match[1] ?? "").split(/\s+:\s+/, 2);

    if(definition.startsWith("--"))
      options.push(optionOf(definition.slice(2), description));
    else
      args.push(argumentOf(definition, description, args, signature));
  }

  return { name, arguments: args, options };
}

function argumentOf(definition: string, description: string, before: readonly ArgumentDefinition[], signature: string): ArgumentDefinition {
  const list = definition.endsWith("*");
  const body = list ? definition.slice(0, -1) : definition;
  const optional = body.endsWith("?");
  const [name = "", fallback = null] = optional ? [body.slice(0, -1)] : body.split(/=(.*)/s, 2);
  const required = !optional && fallback === null;

  if(!/^[\w-]+$/.test(name))
    throw new Error(`The signature "${signature}" has an argument without a name it can have: {${definition}}.`);

  if(before.some((argument) => argument.list))
    throw new Error(`The signature "${signature}" has an argument after a list, which takes the rest.`);

  if(required && before.some((argument) => !argument.required))
    throw new Error(`The signature "${signature}" has a required argument, ${name}, after an optional one.`);

  return { name, required, list, fallback, description };
}

function optionOf(definition: string, description: string): OptionDefinition {
  const [shortcut, rest] = /^([A-Za-z])\|(.+)$/s.exec(definition)?.slice(1) ?? [null, definition];
  const body = rest ?? definition;
  const equals = body.indexOf("=");

  if(equals < 0)
    return { name: body, shortcut: shortcut ?? null, mode: "flag", fallback: null, description };

  const name = body.slice(0, equals);
  const value = body.slice(equals + 1);

  if(value == "*")
    return { name, shortcut: shortcut ?? null, mode: "list", fallback: null, description };

  return { name, shortcut: shortcut ?? null, mode: "value", fallback: value === "" ? null : value, description };
}

// Reads what a command was given by its definition, as Symfony's input does Laravel's: `--name=value` or
// `--name value`, `-X value`, `--` before arguments that start with a dash. What it doesn't take is a
// CommandError, saying so.
export function parseInput(definition: CommandDefinition, tokens: readonly string[]) {
  const given: string[] = [];
  const options: Record<string, unknown> = {};
  let rest = false;

  // Sets an option from the value given with it (`--days=30`, `-Qhigh`), or else from the next token if that isn't another option's; the index it
  // was read to, one on when the next token was its value.
  const take = (option: OptionDefinition, inline: string | undefined, at: number) => {
    if(option.mode == "flag") {
      if(inline !== undefined)
        throw new CommandError(`The "--${option.name}" option takes no value.`);

      options[option.name] = true;
      return at;
    }

    let value = inline;
    let index = at;
    const next = tokens[index + 1];

    if(value === undefined && next !== undefined && !next.startsWith("-")) {
      value = next;
      index++;
    }

    if(option.mode == "list")
      options[option.name] = [...listOf(options[option.name]), ...value === undefined ? [] : [value]];
    else
      options[option.name] = value ?? option.fallback;

    return index;
  };

  for(let index = 0; index < tokens.length; index++) {
    const token = tokens[index] ?? "";

    if(rest || token == "-" || !token.startsWith("-")) {
      given.push(token);
      continue;
    }

    if(token == "--") {
      rest = true;
      continue;
    }

    // A long option is one; a short token is a run of them (`-mcr`), as Symfony's: each flag letter is set, and the first letter
    // that takes a value takes what follows it in the token (`-Qhigh`, `-Q=high`), or else the next token (`-Q high`).
    if(token.startsWith("--")) {
      const [key = "", inline] = splitOnce(token.slice(2), "=");
      const option = definition.options.find((candidate) => candidate.name == key);

      if(!option)
        throw new CommandError(`The "--${key}" option doesn't exist.`);

      index = take(option, inline, index);
      continue;
    }

    const letters = token.slice(1);

    for(let at = 0; at < letters.length; at++) {
      const key = letters.charAt(at);
      const option = definition.options.find((candidate) => candidate.shortcut == key);

      if(!option)
        throw new CommandError(`The "-${key}" option doesn't exist.`);

      const after = letters.slice(at + 1);

      if(option.mode != "flag") {
        index = take(option, after === "" ? undefined : after.replace(/^=/, ""), index);
        break;
      }

      if(after.startsWith("="))
        throw new CommandError(`The "--${option.name}" option takes no value.`);

      take(option, undefined, index);
    }
  }

  const args: Record<string, unknown> = {};

  definition.arguments.forEach((argument, position) => {
    if(argument.list) {
      args[argument.name] = given.slice(position);

      if(argument.required && !given.slice(position).length)
        throw new CommandError(`Not enough arguments (missing: "${argument.name}").`);

      return;
    }

    const value = given[position];

    if(value === undefined && argument.required)
      throw new CommandError(`Not enough arguments (missing: "${argument.name}").`);

    args[argument.name] = value ?? argument.fallback;
  });

  if(!definition.arguments.some((argument) => argument.list) && given.length > definition.arguments.length)
    throw new CommandError(`Too many arguments: ${definition.name} takes ${definition.arguments.length}, and was given ${given.length}.`);

  for(const option of definition.options) {
    if(!(option.name in options))
      options[option.name] = option.mode == "flag" ? false : option.mode == "list" ? [] : option.fallback;
  }

  return { arguments: args, options };
}

function splitOnce(text: string, separator: string): [string, string | undefined] {
  const at = text.indexOf(separator);

  return at < 0 ? [text, undefined] : [text.slice(0, at), text.slice(at + separator.length)];
}

function listOf(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item) => typeof item == "string") : [];
}

// Whether a module's default export is a command's class.
export function isCommandClass(value: unknown, base: abstract new () => object): value is CommandClass {
  return typeof value == "function" && value.prototype instanceof base;
}

// Whether what the kernel read for an argument or option is what the signature's type says it is, which it
// is: parseInput() reads each by the same signature TypeScript does. It's what lets argument() and option()
// give them typed.
export function isInputValue<TValue>(_value: unknown): _value is TValue {
  return true;
}

const COLORS = { green: 32, yellow: 33, red: 31, cyan: 36, gray: 90, bold: 1 };

// Text in a color, when the output takes colors.
export function styled(text: string, color: keyof typeof COLORS, ansi: boolean) {
  return ansi ? `\u001b[${COLORS[color]}m${text}\u001b[0m` : text;
}

// Whether to write colors: to a terminal, unless NO_COLOR is set.
export function ansiFor(stream: Writable) {
  return Boolean(stream.isTTY) && !process.env["NO_COLOR"];
}
