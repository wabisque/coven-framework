import { env } from "@coven-js/config";

export default {
  name: env("APP_NAME", "Coven"),
  env: env("APP_ENV", "production"),
  debug: env("APP_DEBUG", false),
};
