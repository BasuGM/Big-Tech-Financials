export const SANKEY_NODE_GAP = 18;

export function sharedPlotHeights(
  columns: { sum: number; count: number }[][],
  gap = SANKEY_NODE_GAP,
  maxHeight = 640,
) {
  const heightFor = (stats: { sum: number; count: number }[], scale: number) =>
    stats.reduce((max, column) => Math.max(max, scale * column.sum + Math.max(0, column.count - 1) * gap), 0);

  const tallest = (scale: number) => Math.max(0, ...columns.map((stats) => heightFor(stats, scale)));
  if (columns.length === 0 || tallest(1) === 0) {
    return { heights: columns.map(() => 520), shared: false };
  }

  let low = 0;
  let high = 1;
  while (tallest(high) < maxHeight && high < 1e6) high *= 2;
  for (let step = 0; step < 48; step += 1) {
    const mid = (low + high) / 2;
    if (tallest(mid) > maxHeight) high = mid;
    else low = mid;
  }
  const heights = columns.map((stats) => Math.max(1, Math.round(heightFor(stats, low))));
  return { heights, shared: true, pixelsPerUnit: low };
}
