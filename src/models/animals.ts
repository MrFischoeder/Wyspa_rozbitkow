import { type BufferGeometry, IcosahedronGeometry } from "three";
import type { AnimalId } from "../game/data/animals";
import { palette } from "../world/palette";
import { boarBody, createJaguar } from "./beasts";
import { merge, part } from "./mesh";

/** Zwierzę patrzy w stronę +z. Oczy są osobno, bo świecą w ciemności. */
export interface AnimalModel {
  body: BufferGeometry;
  eyes: BufferGeometry;
}

const eyes = (x: number, y: number, z: number, size: number) =>
  merge([-1, 1].map((side) => part(new IcosahedronGeometry(size, 0), palette.nightEyes, { at: [side * x, y, z] })));

/** Nocni napastnicy to te same modele co dzienne stworzenia, tylko z oczami osobno. */
const createBoar = (): AnimalModel => ({ body: boarBody(), eyes: eyes(0.13, 0.655, 0.7, 0.035) });
const createPanther = (): AnimalModel => ({ body: createJaguar(true), eyes: eyes(0.09, 0.92, 1.13, 0.032) });

export const createAnimal = (id: AnimalId): AnimalModel => (id === "boar" ? createBoar() : createPanther());
