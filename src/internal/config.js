import { Configuration } from "#config";
import { getApp } from "#internal/app.js";

/**
 * @returns {Configuration}
 */
export function getConfig() {
  return getApp().make(Configuration);
}
