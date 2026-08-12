/** A stable pseudo-random value in [0, 1), safe to use while rendering. */
export function deterministicUnit(index: number, salt = 0) {
  const value = Math.sin((index + 1) * 12.9898 + (salt + 1) * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

/** Keep inline CSS identical before and after hydration. */
export function deterministicCss(value: number, unit = '') {
  return `${value.toFixed(4)}${unit}`;
}
