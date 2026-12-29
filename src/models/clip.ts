import { BufferAttribute, BufferGeometry } from "three";

// Wycinanie prostopadłościanów z siatek: w ten sposób w kadłubach z Meshy powstają przejścia, włazy i osobna nadbudówka.

export type Cut = readonly [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number];
type Corner = number[];

/** Dzieli wielokąt płaszczyzną: część po dodatniej i po ujemnej stronie. */
function split(shape: Corner[], axis: number, edge: number, sign: number): [Corner[], Corner[]] {
  const front: Corner[] = [], back: Corner[] = [];
  shape.forEach((a, i) => {
    const b = shape[(i + 1) % shape.length]!, da = (a[axis]! - edge) * sign, db = (b[axis]! - edge) * sign;
    (da >= 0 ? front : back).push(a);
    if (da >= 0 !== db >= 0) { const t = da / (da - db), mid = a.map((v, k) => v + (b[k]! - v) * t); front.push(mid); back.push(mid); }
  });
  return [front, back];
}

/** Rozcina siatkę na to, co jest w prostopadłościanie, i na resztę. */
export function carve(geometry: BufferGeometry, box: Cut): { inside: BufferGeometry; outside: BufferGeometry } {
  const position = geometry.getAttribute("position"), color = geometry.getAttribute("color"), kept: { list: number[]; paint: number[] }[] = [{ list: [], paint: [] }, { list: [], paint: [] }];
  const put = (into: number, shape: Corner[], from: number) => { const { list, paint } = kept[into]!; for (let i = 2; i < shape.length; i++) for (const corner of [shape[0]!, shape[i - 1]!, shape[i]!]) { list.push(...corner); paint.push(color.getX(from), color.getY(from), color.getZ(from)); } };
  for (let i = 0; i < position.count; i += 3) {
    let shape: Corner[] = [0, 1, 2].map((k) => [position.getX(i + k), position.getY(i + k), position.getZ(i + k)]);
    const apart = [0, 1, 2].some((axis) => shape.every((p) => p[axis]! <= box[axis * 2]!) || shape.every((p) => p[axis]! >= box[axis * 2 + 1]!));
    if (apart) { put(1, shape, i); continue; }
    for (let side = 0; side < 6 && shape.length > 2; side++) {
      const [inner, outer] = split(shape, side >> 1, box[side]!, side % 2 ? -1 : 1);
      if (outer.length > 2) put(1, outer, i);
      shape = inner;
    }
    if (shape.length > 2) put(0, shape, i);
  }
  const [inside, outside] = kept.map(({ list, paint }) => {
    const made = new BufferGeometry();
    made.setAttribute("position", new BufferAttribute(new Float32Array(list), 3));
    made.setAttribute("color", new BufferAttribute(new Float32Array(paint), 3));
    made.computeVertexNormals();
    return made;
  });
  return { inside: inside!, outside: outside! };
}
/** Siatka bez podanych prostopadłościanów. */
export const cutOut = (geometry: BufferGeometry, boxes: readonly Cut[]) => boxes.reduce((left, box) => carve(left, box).outside, geometry);
