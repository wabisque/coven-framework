import { getApp } from './app.js';
import Configuration from '#config/Configuration.js';

/**
 * @returns {Configuration}
 */
export function getConfig() {
  return getApp().make(Configuration);
}
