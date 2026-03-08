const INDEX_REGEXP = /^0|[1-9]\d*$/;

/**
 * @param {string} value
 * @returns {boolean}
 */
export function isIndex(value) {
  return INDEX_REGEXP.test(value);
}

/**
 * @param {*[] | Record<*, *>} value
 * @returns {string}
 */
export function nextIndex(value) {
  if (Array.isArray(value))
    return value.length.toString();

  return (Math.max(
    -1,
    ...Object.keys(value).filter(isIndex).map(Number)) + 1
  ).toString();
}
