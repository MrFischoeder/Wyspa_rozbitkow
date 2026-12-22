import { type BufferGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PointLight } from "three";
import { CLOCK, RAFT } from "../game/data/balance";
import type { Building, GameState, Place } from "../game/state";
import { createCampfire, createFlames, createRaft, createShelter } from "../models/camp";
import type { Ground } from "./field";
import type { Point } from "./hex";
import { palette } from "./palette";

export interface CampView {
  object: Group;
  /** Jedyne ruchome światło w grze: ognisko albo pochodnia gracza. */
  light: PointLight;
  /** Ustawia budowle z bieżącego heksu. */
  show(field: Ground, buildings: readonly Building[], raft: GameState["raft"], zone: number | null): void;
  /** Ogień migocze i po zmierzchu oświetla okolicę. */
  update(now: number, minute: number, player: Point, still: boolean): void;
  /** Ustawia tratwę na wodzie podczas odpływania. Zwraca wysokość pokładu. */
  float(at: Point, turn: number, now: number): number;
}

export function createCampView(): CampView {
  const object = new Group(), standing = new Group();
  const material = new MeshLambertMaterial({ vertexColors: true, flatShading: true }), glow = new MeshBasicMaterial({ vertexColors: true });
  const shelter = createShelter(), campfire = createCampfire(), flames = createFlames();
  // Światło istnieje cały czas, bo dodanie go później zmusiłoby telefon do przebudowy shaderów.
  const light = new PointLight(palette.flame, 0, 22, 1.4);
  object.add(standing, light);
  let fires: Mesh[] = [], raftMesh: Mesh | null = null;

  const put = (geometry: BufferGeometry, place: Place, field: Ground, look: MeshLambertMaterial | MeshBasicMaterial = material) => {
    const mesh = new Mesh(geometry, look);
    mesh.position.set(place.x, Math.max(0, field.heightAt(place.x, place.z)), place.z);
    mesh.rotation.y = place.turn;
    mesh.castShadow = mesh.receiveShadow = look === material;
    standing.add(mesh);
    return mesh;
  };
  return {
    object,
    light,
    show(field, buildings, raft, zone) {
      standing.clear();
      raftMesh?.geometry.dispose();
      raftMesh = null;
      fires = [];
      for (const building of buildings) {
        if (building.zone !== zone) continue;
        if (building.id === "shelter") put(shelter, building, field);
        else {
          put(campfire, building, field);
          fires.push(put(flames, building, field, glow));
        }
      }
      if (raft.place?.zone === zone) raftMesh = put(createRaft({ wood: raft.wood / RAFT.materials.wood, rope: raft.rope / RAFT.materials.rope, food: Math.min(1, raft.food / RAFT.food) }), raft.place, field);
    },
    update(now, minute, player, still) {
      const distance = (fire: Mesh) => Math.hypot(fire.position.x - player.x, fire.position.z - player.z);
      const nearest = fires.reduce<Mesh | null>((best, fire) => (!best || distance(fire) < distance(best) ? fire : best), null);
      const flicker = still ? 0 : Math.sin(now * 11) * 0.08 + Math.sin(now * 7.3) * 0.06;
      for (const fire of fires) fire.scale.set(1 - flicker * 0.5, 1 + flicker, 1 - flicker * 0.5);
      light.intensity = 0;
      if (!nearest) return;
      const dark = Math.min(1, Math.max(0.12, (minute - (CLOCK.dusk - 100)) / 100));
      light.position.copy(nearest.position).y += 1.3;
      light.intensity = 26 * dark * (1 + flicker);
    },
    float(at, turn, now) {
      if (!raftMesh) return 0;
      raftMesh.position.set(at.x, Math.max(raftMesh.position.y - 0.02, -0.12) + Math.sin(now * 1.6) * 0.004, at.z);
      raftMesh.rotation.y = turn;
      return raftMesh.position.y + 0.48;
    },
  };
}
