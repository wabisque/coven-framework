import { env } from "@coven-js/config";

export default {
  default: "mysql" as "mysql" | "pgsql",
  connections: {
    mysql: {
      host: env("DB_HOST", "127.0.0.1"),
      port: env("DB_PORT", 3306),
      password: env("DB_PASSWORD"),
    },
  },
};
