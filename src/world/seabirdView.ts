import { BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Mesh, MeshLambertMaterial } from "three";
import { palette } from "./palette";
import type { Seabird, SeabirdKind } from "./seabirds";

type Spot = readonly [number, number, number];
interface Shape {
  /** Przekroje tułowia od dzioba do ogona: położenie wzdłuż, promień, wysokość środka i kolor. */
  body: readonly (readonly [number, number, number, number])[];
  /** Skrzydło: rozpiętość do łokcia i do końca, szerokość przy tułowiu, w łokciu i na końcu, cofnięcie końca. */
  wing: { elbow: number; tip: number; root: number; mid: number; end: number; back: number; inner: number; outer: number };
  tail: { long: number; wide: number; fork: number; color: number };
  legs: number;
  /** Trochę więksi niż w naturze, bo na telefonie widać ich z daleka. */
  size: number;
}
const { gullWhite: white, gullGrey: grey, beakYellow: yellow, frigateBlack: black, throat, albatrossWing: brown } = palette;
const shapes: Record<SeabirdKind, Shape> = {
  gull: { body: [[0.42, 0, 0.05, yellow], [0.3, 0.03, 0.06, yellow], [0.26, 0.07, 0.07, white], [0.14, 0.075, 0.05, white], [0, 0.115, 0, white], [-0.2, 0.08, 0, white], [-0.34, 0.02, 0.01, white]], wing: { elbow: 0.36, tip: 0.86, root: 0.26, mid: 0.22, end: 0.05, back: 0.24, inner: grey, outer: grey }, tail: { long: 0.17, wide: 0.11, fork: 0, color: white }, legs: yellow, size: 1.35 },
  frigate: { body: [[0.72, 0, 0.0, grey], [0.5, 0.025, 0.05, grey], [0.46, 0.07, 0.06, black], [0.3, 0.09, 0.0, throat], [0.08, 0.13, 0, black], [-0.25, 0.08, 0, black], [-0.45, 0.03, 0.01, black]], wing: { elbow: 0.55, tip: 1.5, root: 0.3, mid: 0.26, end: 0.03, back: 0.42, inner: black, outer: black }, tail: { long: 0.55, wide: 0.2, fork: 0.42, color: black }, legs: black, size: 1.6 },
  albatross: { body: [[0.78, 0, 0.03, yellow], [0.56, 0.045, 0.05, yellow], [0.5, 0.1, 0.06, white], [0.32, 0.11, 0.03, white], [0.05, 0.18, 0, white], [-0.32, 0.12, 0, white], [-0.52, 0.04, 0.01, white]], wing: { elbow: 0.85, tip: 2, root: 0.3, mid: 0.26, end: 0.05, back: 0.2, inner: brown, outer: brown }, tail: { long: 0.18, wide: 0.15, fork: 0, color: brown }, legs: yellow, size: 1.3 },
};
/** Najwięcej trójkątów na jednego ptaka i najwięcej ptaków naraz. */
const MOST = { triangles: 64, birds: 26 };

/** Wszystkie ptaki to jedna siatka, składana co klatkę: jest ich mało, a każdy inaczej rusza skrzydłami. */
export function createSeabirdView() {
  const spots = new Float32Array(MOST.birds * MOST.triangles * 9), tints = new Float32Array(spots.length), geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(spots, 3).setUsage(DynamicDrawUsage));
  geometry.setAttribute("color", new BufferAttribute(tints, 3).setUsage(DynamicDrawUsage));
  const material = new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.16 }), mesh = new Mesh(geometry, material), color = new Color();
  mesh.frustumCulled = false;
  return {
    object: mesh,
    set(birds: readonly Seabird[]) {
      let used = 0;
      for (const { kind, x, y, z, heading, bank, flap, beat, folded, afloat } of birds.slice(0, MOST.birds)) {
        const { body, wing, tail, legs, size } = shapes[kind], sin = Math.sin(heading), cos = Math.cos(heading), sb = Math.sin(bank), cb = Math.cos(bank), lift = folded * (afloat ? 0.07 : 0.24);
        const vertex = ([a, b, c]: Spot) => { const u = (a * cb - b * sb) * size, v = (a * sb + b * cb + lift) * size, w = c * size; spots[used * 3] = x + u * cos + w * sin; spots[used * 3 + 1] = y + v; spots[used * 3 + 2] = z - u * sin + w * cos; tints[used * 3] = color.r; tints[used * 3 + 1] = color.g; tints[used * 3 + 2] = color.b; used++; };
        const quad = (a: Spot, b: Spot, c: Spot, d: Spot, tint: number) => { color.set(tint); for (const p of [a, b, c, a, c, d]) vertex(p); }, triangle = (a: Spot, b: Spot, c: Spot, tint: number) => { color.set(tint); for (const p of [a, b, c]) vertex(p); };
        for (let n = 1; n < body.length; n++) {
          const [c0, r0, h0, tint] = body[n - 1]!, [c1, r1, h1] = body[n]!, corner = (c: number, r: number, h: number, k: number): Spot => [Math.cos((k * Math.PI) / 2) * r, h + Math.sin((k * Math.PI) / 2) * r, c];
          for (let k = 0; k < 4; k++) quad(corner(c0, r0, h0, k), corner(c0, r0, h0, k + 1), corner(c1, r1, h1, k + 1), corner(c1, r1, h1, k), tint);
        }
        const stroke = Math.sin(flap) * beat, inner = 0.16 + stroke * 0.55, outer = inner - 0.22 + Math.sin(flap - 0.9) * beat * 0.5;
        for (const side of [-1, 1] as const) {
          if (folded > 0.5) {
            // Złożone skrzydło leży wzdłuż boku, a czarne lotki wystają nad ogonem.
            quad([side * 0.09, 0.1, 0.1], [side * 0.125, 0, 0.06], [side * 0.1, 0, -0.26], [side * 0.05, 0.09, -0.3], wing.inner);
            triangle([side * 0.09, 0.01, -0.24], [side * 0.05, 0.09, -0.28], [side * 0.02, 0.04, -0.5], black);
            if (!afloat) quad([side * 0.04, -0.08, 0.01], [side * 0.055, -0.08, 0.01], [side * 0.055, -0.24, 0.03], [side * 0.04, -0.24, 0.03], legs);
            continue;
          }
          const root = body[4]![1] * 0.7, elbow: Spot = [side * (root + Math.cos(inner) * wing.elbow), Math.sin(inner) * wing.elbow, 0], along = wing.tip - wing.elbow, reach = 0.62;
          const at = (part: number, back: number): Spot => [elbow[0] + side * Math.cos(outer) * along * part, elbow[1] + Math.sin(outer) * along * part, back];
          const front = 0.17, mid = front + 0.04, bend = mid - wing.back * reach, chord = wing.mid + (wing.end - wing.mid) * reach;
          quad([side * root, 0.03, front], [elbow[0], elbow[1], mid], [elbow[0], elbow[1], mid - wing.mid], [side * root, 0.02, front - wing.root], wing.inner);
          quad([elbow[0], elbow[1], mid], at(reach, bend), at(reach, bend - chord), [elbow[0], elbow[1], mid - wing.mid], wing.outer);
          quad(at(reach, bend), at(1, mid - wing.back - wing.end), at(1, mid - wing.back - wing.end * 2), at(reach, bend - chord), black);
        }
        const end = body.at(-1)![0] + 0.06;
        for (const side of [-1, 1] as const) triangle([0, 0.01, end], [side * tail.wide, 0.01, end - tail.long], [0, 0.01, end - tail.long + tail.fork], tail.color);
      }
      geometry.setDrawRange(0, used);
      geometry.attributes.position!.needsUpdate = geometry.attributes.color!.needsUpdate = true;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
