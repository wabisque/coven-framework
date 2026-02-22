import { getApp } from './app.js';
import Environment from '#env/Environment.js';

/**
 * @returns {Environment}
 */
export function getEnv() {
  return getApp().make(Environment);
}
