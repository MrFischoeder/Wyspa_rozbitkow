import { type BufferGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PointLight } from "three";
import { CLOCK } from "../game/data/balance";
import { boatTypes } from "../game/data/boats";
import type { GameState, Place } from "../game/state";
import { createBoat, createYard } from "../models/boats";
import { createCampfire, createFlames, createShelter } from "../models/camp";
import type { Ground } from "./field";
import type { Point } from "./hex";
import { palette } from "./palette";

export interface CampView {
  object: Group;
  /** Jedyne ruchome światło w grze: ognisko albo pochodnia gracza. */
  light: PointLight;
  /** Ustawia budowle i łodzie z bieżącego heksu. */
  show(field: Ground, state: GameState): void;
  /** Ogień migocze i po zmierzchu oświetla okolicę. */
  update(now: number, minute: number, player: Point, still: boolean): void;
}

export function createCampView(): CampView {
  const object = new Group(), standing = new Group();
  const material = new MeshLambertMaterial({ vertexColors: true, flatShading: true }), glow = new MeshBasicMaterial({ vertexColors: true });
  const shelter = createShelter(), campfire = createCampfire(), flames = createFlames();
  // Światło istnieje cały czas, bo dodanie go później zmusiłoby telefon do przebudowy shaderów.
  const light = new PointLight(palette.flame, 0, 22, 1.4);
  object.add(standing, light);
  let fires: Mesh[] = [];
  /** Siatki łodzi zależą od gry, więc powstają na nowo przy każdej zmianie. */
  const hulls: BufferGeometry[] = [];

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
    show(field, state) {
      standing.clear();
      for (const old of hulls.splice(0)) old.dispose();
      fires = [];
      if (field.place !== "hex") return;
      const { zone } = state;
      for (const building of state.buildings) {
        if (building.zone !== zone) continue;
        if (building.id === "shelter") put(shelter, building, field);
        else {
          put(campfire, building, field);
          fires.push(put(flames, building, field, glow));
        }
      }
      const add = (geometry: BufferGeometry, place: Place) => { hulls.push(geometry); put(geometry, place, field); };
      for (const boat of state.boats) if (boat.zone === zone) add(createBoat(boat.id), boat);
      for (const yard of state.yards) if (yard.place.zone === zone) {
        const wanted = Object.entries(boatTypes[yard.boat].materials), done = wanted.reduce((sum, [id, count]) => sum + (yard.stored[id as keyof typeof yard.stored] ?? 0) / count, 0);
        add(createYard(done / wanted.length), yard.place);
      }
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
  };
}
