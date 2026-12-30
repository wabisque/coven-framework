import type { Readable } from "node:stream";
import type Command from "#console/Command";

export { default as Command } from "#console/Command";
export { default as CommandError } from "#console/CommandError";
export { default as ConsoleKernel } from "#console/ConsoleKernel";

// A command's class, as the kernel makes it: with nothing, or from the container when it's bound there.
export type CommandClass = new () => RunnableCommand;

// What the kernel needs of a command, whatever its signature.
export interface RunnableCommand {
  readonly signature: string;
  readonly description: string;
  handle(): unknown;
}

// The class Command.signature() gives, to extend: a Command whose signature is set, and handle() still to
// write.
export interface SignedCommand<TSignature extends string> extends Command<TSignature> {
  readonly signature: TSignature;
}

export interface ConsoleKernelOptions {
  // The commands it runs besides those its app's providers registered (registerCommands()).
  readonly commands?: readonly CommandClass[];
  // Folders, from the app's base path, whose files' default exports are commands; `app/Console/Commands`
  // unless said, as Laravel's.
  readonly load?: readonly string[];
  // Where it writes; the process's own unless said, for a test.
  readonly stdout?: Writable;
  readonly stderr?: Writable;
  // What it reads, for a command that asks (`tinker`); the process's own unless said, for a test.
  readonly stdin?: Readable;
  // Its name in its own help, as the app runs it: `node coven.ts` unless said.
  readonly name?: string;
}

// Somewhere a command writes text.
export interface Writable {
  write(text: string): unknown;
  readonly isTTY?: boolean;
}

// ---------- Signatures, as TypeScript reads them ----------
// A signature is Laravel's: `"invoices:remind {organisation} {when?} {ids*} {--days=7} {--Q|queue=} {--dry-run}"`
// — arguments in order, `?` optional, `=` with a default, `*` a list; options with `--`, a value after `=`
// (with a default, or none, or `*` for a list), else a flag; `X|` a one-letter shortcut; ` : ` a description.

// What argument() takes: the names of the signature's arguments.
export type ArgumentName<TSignature extends string> = string extends TSignature ? string : ArgumentNameOf<ArgumentToken<TSignature>>;

// What argument() gives: a list for `*`, null for an optional one not given, else the text.
export type ArgumentValue<TSignature extends string, TName extends string> = string extends TSignature
  ? string | string[] | null
  : At<{ [TToken in ArgumentToken<TSignature> as ArgumentNameOf<TToken>]: ArgumentValueOf<TToken> }, TName>;

// What option() takes: the names of the signature's options, without their dashes.
export type OptionName<TSignature extends string> = string extends TSignature ? string : OptionNameOf<OptionBody<TSignature>>;

// What option() gives: a boolean for a flag, a list for `=*`, null for `=` not given, else the text.
export type OptionValue<TSignature extends string, TName extends string> = string extends TSignature
  ? string | string[] | boolean | null
  : At<{ [TBody in OptionBody<TSignature> as OptionNameOf<TBody>]: OptionValueOf<TBody> }, TName>;

// All of a command's arguments, and options, by name.
export type CommandArguments<TSignature extends string> = { [TName in ArgumentName<TSignature>]: ArgumentValue<TSignature, TName> };
export type CommandOptions<TSignature extends string> = { [TName in OptionName<TSignature>]: OptionValue<TSignature, TName> };

type At<TObject, TKey> = TKey extends keyof TObject ? TObject[TKey] : never;

// What's between each `{` and `}`, its description cut off.
type Tokens<TSignature extends string> = TSignature extends `${string}{${infer IToken}}${infer IRest}`
  ? Trim<IToken extends `${infer IDefinition} : ${string}` ? IDefinition : IToken> | Tokens<IRest>
  : never;

type Trim<TText extends string> = TText extends ` ${infer IRest}` ? Trim<IRest> : TText extends `${infer IRest} ` ? Trim<IRest> : TText;

type ArgumentToken<TSignature extends string> = Exclude<Tokens<TSignature>, `--${string}`>;

type ArgumentNameOf<TToken extends string> = TToken extends `${infer IName}?*`
  ? IName
  : TToken extends `${infer IName}*`
    ? IName
    : TToken extends `${infer IName}?`
      ? IName
      : TToken extends `${infer IName}=${string}` ? IName : TToken;

type ArgumentValueOf<TToken extends string> = TToken extends `${string}*`
  ? string[]
  : TToken extends `${string}?` ? string | null : string;

// An option's definition without its dashes and shortcut: `queue=` for `--Q|queue=`.
type OptionBody<TSignature extends string> = Tokens<TSignature> extends infer IToken
  ? IToken extends `--${infer IBody}` ? IBody extends `${string}|${infer IRest}` ? IRest : IBody : never
  : never;

type OptionNameOf<TBody extends string> = TBody extends `${infer IName}=${string}` ? IName : TBody;

type OptionValueOf<TBody extends string> = TBody extends `${string}=*`
  ? string[]
  : TBody extends `${string}=`
    ? string | null
    : TBody extends `${string}=${string}` ? string : boolean;
