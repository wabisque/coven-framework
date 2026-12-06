// What TypeScript makes of the configuration (H6): once the app declares CovenConfig from its config files'
// exports, config() and Config are typed by dot paths, and a key that isn't there is an error. Checked by
// `tsc -p packages/config/tests`, never run.
import { Config, config, env } from "@coven-js/config";

declare module "@coven-js/config" {
  interface CovenConfig {
    app: typeof import("./fixtures/app/config/app.ts").default;
    database: typeof import("./fixtures/app/config/database.ts").default;
  }
}

export const debug: boolean = config("app.debug");
export const name: string = config("app.name");
export const driver: "mysql" | "pgsql" = config("database.default");
export const port: number = config("database.connections.mysql.port");
export const password: string | undefined = config("database.connections.mysql.password");
export const host: string = new Config().get("database.connections.mysql.host");
export const withFallback: string = config("database.connections.mysql.password", "secret");
export const repository: Config = config();

export const text: string | undefined = env("APP_KEY");
export const flag: boolean = env("APP_DEBUG", false);
export const count: number = env("WORKERS", 4);

new Config().set("app.debug", true);

// @ts-expect-error A key the configuration doesn't have.
config("app.missing");
// @ts-expect-error What's there is typed.
export const wrong: number = config("app.name");
// @ts-expect-error set() takes what's there's type.
new Config().set("app.debug", "yes");
