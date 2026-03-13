import { Environment } from '#env';
import { getApp } from '#internal/app.js';

/**
 * @returns {Environment}
 */
export function getEnv() {
  return getApp().make(Environment);
}
