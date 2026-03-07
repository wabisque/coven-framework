import Environment from '#env/Environment.js';
import { getApp } from '#internal/app.js';

/**
 * @returns {Environment}
 */
export function getEnv() {
  return getApp().make(Environment);
}

export default {
  getApp,
};
