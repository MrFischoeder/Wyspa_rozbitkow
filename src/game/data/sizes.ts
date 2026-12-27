import type { BuildingId } from "./recipes";

/** Ile miejsca zajmują budowle, w metrach od środka. */
export const SIZE: Record<BuildingId, number> = { shelter: 1.8, campfire: 0.75, fireRing: 0.75, spit: 0.75, workshop: 1.1, loom: 1, decorticator: 1, tailor: 1.1, drafting: 1.1, kiln: 1, collector: 0.9, kitchen: 1.1, dryer: 1, rack: 0.9, tripod: 0.8, oven: 1, bed: 1, waterHole: 0.8, dugWell: 1, well: 1.1, composter: 0.9, forge: 1.2, electrics: 1.1, refinery: 1.3, solar: 1.2, lamp: 0.45, pump: 0.8, compressor: 1, tower: 1.5, radio: 1.1, snare: 0.5, pit: 1.2, cage: 0.6, net: 1.2, palisade: 1.2, gate: 1.2, spikes: 1.2, pier: 1.5, watchtower: 1.45, bell: 0.75 };
