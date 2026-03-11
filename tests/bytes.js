/**
 * Formats a number of bytes into a human-readable string with appropriate units.
 * @param {number} bytes - The number of bytes to format.
 * @param {number} [precision=2] - The number of decimal places to include in the result.
 * @returns {string} The formatted file size string.
 */
function formatBytes(bytes, precision = 2) {
  if (bytes === 0) return '0B';

  const breakpoint = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
  const index = Math.floor(Math.log(bytes) / Math.log(breakpoint));
  let number = bytes / Math.pow(breakpoint, index);

  if ((number | 0) != number)
    number = number.toPrecision(precision);

  return `${number}${sizes[index]}`;
}

const values = [
  0,
  1,
  1000,
  495857,
  5868777387373,
].forEach(value => {
  console.log(`[${value}]:`, formatBytes(value, 4));
  console.log('='.repeat(50));
});
