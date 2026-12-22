import { IcosahedronGeometry, InstancedMesh, MeshLambertMaterial, Object3D } from "three";
import { zones } from "../game/data/zones";
import { createRng } from "../game/rng";
import { roughen } from "../models/mesh";
import type { Revealable } from "./island";
import { palette } from "./palette";
import { TILE, zoneCenter, type Terrain } from "./terrain";

const SIDE = 4;
const PER_ZONE = SIDE * SIDE;
/** O tyle nad ziemią sięga mgła. Przydaje się przy trafianiu palcem w zakrytą strefę. */
export const MIST_HEIGHT = 1.8;

/** Obłoki nad nieodkrytymi strefami. Przy odkryciu rozchodzą się i znikają. */
export function createMist(terrain: Terrain): Revealable {
  const mesh = new InstancedMesh(
    roughen(new IcosahedronGeometry(1, 1), 0.08, 3),
    new MeshLambertMaterial({ color: palette.mist, emissive: palette.mistGlow, emissiveIntensity: 0.38, flatShading: true }),
    zones.length * PER_ZONE,
  );
  mesh.frustumCulled = false;
  const rng = createRng(terrain.seed + 77), helper = new Object3D();
  const puffs = Array.from({ length: mesh.count }, (_, i) => {
    const center = zoneCenter(Math.floor(i / PER_ZONE)), cell = TILE / SIDE, n = i % PER_ZONE;
    const dx = ((n % SIDE) - (SIDE - 1) / 2) * cell + (rng() - 0.5) * 1.2;
    const dz = (Math.floor(n / SIDE) - (SIDE - 1) / 2) * cell + (rng() - 0.5) * 1.2;
    return { x: center.x + dx, z: center.z + dz, dx, dz, y: Math.max(0, terrain.heightAt(center.x + dx, center.z + dz)) + 0.3 + rng() * 0.6, size: 1.65 + rng() * 0.6, turn: rng() * 6 };
  });
  const shown = zones.map(() => 0);
  const setReveal = (zone: number, amount: number) => {
    for (let i = zone * PER_ZONE; i < (zone + 1) * PER_ZONE; i++) {
      const p = puffs[i]!, size = Math.max(0.0001, p.size * (1 - amount));
      helper.position.set(p.x + p.dx * amount * 0.6, p.y + amount * 2.5, p.z + p.dz * amount * 0.6);
      helper.rotation.y = p.turn;
      helper.scale.set(size, size * 0.62, size);
      helper.updateMatrix();
      mesh.setMatrixAt(i, helper.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    shown[zone] = amount;
    mesh.visible = shown.some((a) => a < 1);
  };
  zones.forEach((_, zone) => setReveal(zone, 0));
  return { object: mesh, setReveal };
}
