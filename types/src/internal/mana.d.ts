/**
 * @param {string} source
 * @param {number} number
 * @returns {string}
 */
export function getLine(source: string, number: number): string;
/**
 * @param {string} source
 * @returns {string}
 */
export function generateHash(source: string): string;
/**
 * @param {string} source
 * @param {number} index
 * @returns {ManaPosition}
 */
export function getPosition(source: string, index: number): ManaPosition;
/**
 * @param {string} code
 * @param {string} [separator = ',']
 * @returns {string[]}
 */
export function splitCode(code: string, separator?: string): string[];
/**
 * @param {*} value
 * @returns {string}
 */
export function stringify(value: any): string;
import type { ManaPosition } from '#~';
//# sourceMappingURL=mana.d.ts.map