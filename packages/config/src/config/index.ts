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
