export function routeCost(dist: number[][], order: number[]) {
  let total = 0;
  for (let i = 1; i < order.length; i++)
    total += dist[order[i - 1]][order[i]];
  return total;
}

/**
 * Shortest visiting order for points 0..n-1 by the distance matrix, keeping the first point
 * (main pickup) first and the last (main delivery) last. Each [a, b] in precedence means a
 * must come before b (an intermediate pickup before its delivery). Exhaustive with pruning,
 * so callers keep n small (the road matrix allows 12 points).
 */
export function bestStopOrder(dist: number[][], precedence: Array<[number, number]> = []) {
  const n = dist.length;
  const identity = Array.from(
    { length: n },
    (_, i) => i,
  );
  if (n <= 3)
    return identity;
  const mustFollow = new Map<number, number[]>();
  for (const [
    before,
    after,
  ] of precedence) {
    mustFollow.set(
      after,
      [
        ...(mustFollow.get(after) ?? []),
        before,
      ],
    );
  }
  const middle = identity.slice(
    1,
    -1,
  );
  const keepsPrecedence = precedence.every(([
    before,
    after,
  ]) => before < after);
  const visited = new Set<number>();
  const path = [0];
  let best: number[] | null = keepsPrecedence ? identity : null;
  let bestCost = keepsPrecedence
    ? routeCost(
        dist,
        identity,
      )
    : Number.POSITIVE_INFINITY;

  const visit = (cost: number) => {
    if (best && cost >= bestCost)
      return;
    if (path.length === n - 1) {
      const total = cost + dist[path[path.length - 1]][n - 1];
      if (!best || total < bestCost) {
        bestCost = total;
        best = [
          ...path,
          n - 1,
        ];
      }
      return;
    }
    for (const next of middle) {
      if (visited.has(next) || mustFollow.get(next)?.some(before => !visited.has(before)))
        continue;
      visited.add(next);
      const step = dist[path[path.length - 1]][next];
      path.push(next);
      visit(cost + step);
      path.pop();
      visited.delete(next);
    }
  };

  visit(0);
  return best ?? identity;
}
