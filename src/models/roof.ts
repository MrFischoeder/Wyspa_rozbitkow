type Vertex = [x: number, high: number, z: number];

/** Dach rośnie od krawędzi do środka, więc na każdym kształcie wychodzi czterospadowy. Pola mają bok `size`, a środek siatki leży w zerze. */
export function roofShape(covers: (c: number, r: number) => boolean, cols: number, rows: number, size: number, overhang = 0.45): (i: number, j: number) => Vertex {
  const covered = (i: number, j: number) => i >= 0 && j >= 0 && i < cols * 2 && j < rows * 2 && covers(i >> 1, j >> 1);
  return (i, j) => {
    let away = Infinity, dx = 0, dz = 0;
    for (let a = -1; a <= cols * 2; a++) for (let b = -1; b <= rows * 2; b++) {
      if (!covered(a, b)) away = Math.min(away, Math.max(a > i - 1 ? a - i : i - a - 1, b > j - 1 ? b - j : j - b - 1));
    }
    if (away === 0) for (const [a, b] of [[-1, -1], [0, -1], [-1, 0], [0, 0]] as const) if (!covered(i + a, j + b)) { dx += a * 2 + 1; dz += b * 2 + 1; }
    const half = size / 2;
    return [(i - cols) * half + Math.sign(dx) * overhang, away === 0 ? -0.2 : away * half * 0.62, (j - rows) * half + Math.sign(dz) * overhang];
  };
}

/** Trójkąty dachu nad jednym polem. Załamanie biegnie po przekątnej, na której różnica wysokości jest większa. */
export function roofTriangles(vertex: (i: number, j: number) => Vertex, c: number, r: number): Vertex[] {
  const found: Vertex[] = [];
  for (let i = c * 2; i < c * 2 + 2; i++) for (let j = r * 2; j < r * 2 + 2; j++) {
    const [a, b, d, e] = [vertex(i, j), vertex(i + 1, j), vertex(i, j + 1), vertex(i + 1, j + 1)];
    found.push(...(Math.abs(a[1] - e[1]) >= Math.abs(b[1] - d[1]) ? [a, d, e, a, e, b] : [a, d, b, b, d, e]));
  }
  return found;
}
