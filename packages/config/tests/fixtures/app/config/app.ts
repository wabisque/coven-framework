import { env } from "@hex-js/config";

export default {
  name: env("APP_NAME", "Hex"),
  env: env("APP_ENV", "production"),
  debug: env("APP_DEBUG", false),
};
