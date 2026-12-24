import { type BufferGeometry, Float32BufferAttribute } from "three";

// Palce rozbitka. Model z Meshy ma osobne palce, ale kość tylko jedną na całą dłoń, więc zaciśnięcie dłoni to przesunięcie rogów
// (morph) policzone raz przy wczytaniu. Pierwszy cel to prawa dłoń, drugi lewa, a siła od 0 (wyprostowana) do 1 (pięść).

/** Dłoń modelu w pozie T: stawy palców wzdłuż ręki (miejsce, wysokość i zgięcie), a kciuk osobno. */
export interface Hand {
  /** Od tego miejsca zaczyna się dłoń. */
  from: number;
  joints: readonly { x: number; y: number; bend: number }[];
  /** Kciuk to rogi niżej niż `below`, dalej w przód niż `front` i bliżej niż `to`. */
  thumb: { x: number; y: number; bend: number; slide: number; below: number; front: number; to: number };
}
export const HANDS: Record<"man" | "woman", Hand> = {
  man: { from: 0.74, joints: [{ x: 0.812, y: 1.384, bend: 0.95 }, { x: 0.855, y: 1.38, bend: 1.3 }, { x: 0.882, y: 1.373, bend: 0.9 }], thumb: { x: 0.768, y: 1.348, bend: 0.75, slide: 0.022, below: 1.363, front: -0.012, to: 0.822 } },
  woman: { from: 0.655, joints: [{ x: 0.708, y: 1.4, bend: 0.95 }, { x: 0.74, y: 1.398, bend: 1.3 }, { x: 0.765, y: 1.396, bend: 0.9 }], thumb: { x: 0.67, y: 1.382, bend: 0.75, slide: 0.018, below: 1.392, front: -0.004, to: 0.72 } },
};

/** Miejsce rogu przy zaciśniętej dłoni i kąt, o jaki się obrócił. */
export function clenched(out: number, y: number, z: number, { from, joints, thumb }: Hand = HANDS.man): { out: number; y: number; z: number; turn: number } {
  if (out < from) return { out, y, z, turn: 0 };
  if (y < thumb.below && z > thumb.front && out < thumb.to) {
    const t = Math.max(0, Math.min(1, (out - thumb.x) / 0.02)), turn = thumb.bend * t, dx = out - thumb.x, dy = y - thumb.y;
    return { out: thumb.x + dx * Math.cos(turn) + dy * Math.sin(turn), y: thumb.y + dy * Math.cos(turn) - dx * Math.sin(turn), z: z - thumb.slide * t, turn };
  }
  let at = { out, y }, turn = 0;
  // Od czubka do nasady: każdy staw obraca wszystko, co jest za nim.
  for (const joint of [...joints].reverse()) {
    if (out <= joint.x) continue;
    const dx = at.out - joint.x, dy = at.y - joint.y;
    at = { out: joint.x + dx * Math.cos(joint.bend) + dy * Math.sin(joint.bend), y: joint.y + dy * Math.cos(joint.bend) - dx * Math.sin(joint.bend) };
    turn += joint.bend;
  }
  return { ...at, z, turn };
}

export function addFists(geometry: BufferGeometry, hand: Hand = HANDS.man): void {
  const spots = geometry.getAttribute("position"), normals = geometry.getAttribute("normal"), moves = [], turns = [];
  for (const side of [-1, 1]) {
    const move = new Float32Array(spots.count * 3), lean = new Float32Array(spots.count * 3);
    for (let i = 0; i < spots.count; i++) {
      const x = spots.getX(i), y = spots.getY(i), z = spots.getZ(i);
      if (x * side < hand.from) continue;
      const to = clenched(x * side, y, z, hand), nx = normals.getX(i) * side, ny = normals.getY(i);
      move.set([to.out * side - x, to.y - y, to.z - z], i * 3);
      lean.set([(nx * (Math.cos(to.turn) - 1) + ny * Math.sin(to.turn)) * side, ny * (Math.cos(to.turn) - 1) - nx * Math.sin(to.turn), 0], i * 3);
    }
    moves.push(new Float32BufferAttribute(move, 3));
    turns.push(new Float32BufferAttribute(lean, 3));
  }
  geometry.morphAttributes.position = moves;
  geometry.morphAttributes.normal = turns;
  geometry.morphTargetsRelative = true;
}
