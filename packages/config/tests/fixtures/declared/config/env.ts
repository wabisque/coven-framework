import { defineEnv } from "@coven-js/config";

export default defineEnv({
  COVEN_D_URL: "string",
  COVEN_D_PORT: { type: "number", default: 3306 },
  COVEN_D_DEBUG: "boolean?",
  COVEN_D_MODE: { type: "string", values: ["local", "production"] },
});
