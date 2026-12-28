import type { Animal } from "../world/creatures";

/** Numer zwierzęcia na całej mapie: w grze liczy się je osobno na każdym terenie. */
const PER_ZONE = 100_000;
export const keyOf = ({ spawn }: Pick<Animal, "spawn">) => (spawn.zone ?? 0) * PER_ZONE + spawn.id;
export const idsOf = (key: number) => ({ id: key % PER_ZONE, zone: Math.floor(key / PER_ZONE) });
/** Mieszkańcy podziemi dostają na telefonie numer terenu od tego miejsca w górę, bo w grze nie mają żadnego. */
export const DENS = 1000;
export const denKey = (site: number, id: number) => (DENS + site) * PER_ZONE + id;
