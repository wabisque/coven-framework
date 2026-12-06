// What TypeScript makes of declared environment variables (H50): `env("PORT")` typed by what config/env.ts says, a name it doesn't declare an error. Its own project, as declaring CovenEnv
// changes env() for every file in the program. Checked by `tsc -p packages/config/tests/env`, never run.
import { env } from "@coven-js/config";

// Declared variables (H50): typed by what config/env.ts says, once the app declares CovenEnv.
declare module "@coven-js/config" {
  interface CovenEnv {
    variables: {
      URL: "string";
      PORT: { type: "number"; default: 3306 };
      DEBUG: "boolean?";
      MODE: { type: "string"; values: readonly ["local", "production"] };
    };
  }
}

const url: string = env("URL");
const port: number = env("PORT");
const debug: boolean | undefined = env("DEBUG");
const mode: "local" | "production" | undefined = env("MODE");
// @ts-expect-error a variable that isn't declared
env("NOPE");
// @ts-expect-error a string isn't a number
const wrong: string = env("PORT");
void [url, port, debug, mode, wrong];
