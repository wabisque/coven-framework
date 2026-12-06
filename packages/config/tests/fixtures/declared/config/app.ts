import { env } from "@coven-js/config";

export default { url: env("COVEN_D_URL"), port: env("COVEN_D_PORT"), debug: env("COVEN_D_DEBUG"), mode: env("COVEN_D_MODE") };
