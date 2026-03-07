import Configuration from '#config/Configuration.js';
import { getApp } from '#internal/app.js';

/**
 * @returns {Configuration}
 */
export function getConfig() {
  return getApp().make(Configuration);
}

export default {
  getConfig,
};
