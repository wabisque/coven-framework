export { default as Config } from "#config/Config";

// The app's configuration, as TypeScript knows it (H6): empty until the app says what its config files
// export, as Mana's ManaInjections is —
//
//   declare module "@coven-js/coven" {
//     interface CovenConfig {
//       app: typeof import("../config/app.ts").default;
//       database: typeof import("../config/database.ts").default;
//     }
//   }
//
// — after which config("database.default") is typed, and a key it doesn't have is an error.
export interface CovenConfig {}

// A dot path into the configuration: every key, and every key inside an object's (`database.connections.mysql
// .host`). Arrays and functions are where paths stop. Any string, while the app hasn't declared CovenConfig.
export type ConfigKey = keyof CovenConfig extends never ? string : ConfigPath<CovenConfig>;

// What's at a dot path; `unknown` while the app hasn't declared CovenConfig.
export type ConfigValue<TKey extends string> = keyof CovenConfig extends never ? unknown : ConfigPathValue<CovenConfig, TKey>;

type ConfigLeaf = string | number | boolean | bigint | symbol | null | undefined | readonly unknown[] | ((...args: never[]) => unknown);

export type ConfigPath<TConfig> = {
  [TKey in keyof TConfig & string]: TConfig[TKey] extends ConfigLeaf ? TKey : TKey | `${TKey}.${ConfigPath<TConfig[TKey]>}`;
}[keyof TConfig & string];

export type ConfigPathValue<TConfig, TPath extends string> = TPath extends `${infer IHead}.${infer IRest}`
  ? IHead extends keyof TConfig ? ConfigPathValue<TConfig[IHead], IRest> : never
  : TPath extends keyof TConfig ? TConfig[TPath] : never;

// What reading the environment gives with a fallback of each kind (see env()).
export type EnvValue<TFallback> = TFallback extends boolean ? boolean : TFallback extends number ? number : TFallback extends string ? string : TFallback | string;

// The environment's variables, as the app declares them (H50) in config/env.ts, with `defineEnv()`: each a type, `"string"`, `"number"` or `"boolean"`, with a `?` when it may be missing — or `{ type, default, values }`, for
// a default, and for the strings it may be. The app starts only with the environment as declared; and `env("DB_PORT")` is a number. Empty until the app says what its file exports, as CovenConfig is —
//
//   declare module "@coven-js/coven" {
//     interface CovenEnv {
//       variables: typeof import("../config/env.ts").default;
//     }
//   }
export interface CovenEnv {}

export type EnvType = "string" | "number" | "boolean" | "string?" | "number?" | "boolean?";

export type EnvDeclaration = EnvType | {
  readonly type: "string" | "number" | "boolean";
  readonly default?: string | number | boolean;
  readonly values?: readonly string[];
};

export type EnvSchema = Readonly<Record<string, EnvDeclaration>>;

type Variables = CovenEnv extends { variables: infer IVariables } ? IVariables : never;

// A variable's name: any string while the app hasn't declared its variables, else the ones it did.
export type EnvKey = [Variables] extends [never] ? string : keyof Variables & string;

type TypeOf<TType> = TType extends "string" ? string : TType extends "number" ? number : TType extends "boolean" ? boolean : never;

type DeclaredValue<TDeclaration> =
  TDeclaration extends `${infer IType}?` ? TypeOf<IType> | undefined
  : TDeclaration extends string ? TypeOf<TDeclaration>
  : TDeclaration extends { type: infer IType; values: readonly (infer IValue)[] } ? (IValue extends string ? IValue : TypeOf<IType>) | ("default" extends keyof TDeclaration ? never : undefined)
  : TDeclaration extends { type: infer IType; default: unknown } ? TypeOf<IType>
  : TDeclaration extends { type: infer IType } ? TypeOf<IType> | undefined
  : never;

// What reading a variable gives without a fallback: its declared type, or `string | undefined` while none are declared.
export type EnvRead<TKey extends string> = [Variables] extends [never] ? string | undefined : TKey extends keyof Variables ? DeclaredValue<Variables[TKey]> : never;
