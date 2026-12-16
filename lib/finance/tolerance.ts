export const TOLERANCE = 0.01;

export function close(a: number, b: number, tolerance = TOLERANCE) {
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tolerance;
}
