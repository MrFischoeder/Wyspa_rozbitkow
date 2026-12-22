/** Heks z bokami na wschodzie, zachodzie i po skosach. Oś x to wschód, oś z to południe. */
export interface Point { x: number; z: number }

/** Odległość od środka do boku w metrach. Od krawędzi do krawędzi jest dwa razy tyle. */
export const APOTHEM = 300;
export const CORNER = APOTHEM / Math.cos(Math.PI / 6);

export const sides = ["wschód", "południowy wschód", "południowy zachód", "zachód", "północny zachód", "północny wschód"] as const;
export const normals: readonly Point[] = sides.map((_, i) => ({ x: Math.cos((i * Math.PI) / 3), z: Math.sin((i * Math.PI) / 3) }));

/** Najbliższy bok i odległość do niego. Ujemna oznacza punkt poza heksem. */
export function nearestSide({ x, z }: Point): { side: number; distance: number } {
  let side = 0, reach = -Infinity;
  normals.forEach((n, i) => { const r = x * n.x + z * n.z; if (r > reach) { reach = r; side = i; } });
  return { side, distance: APOTHEM - reach };
}
