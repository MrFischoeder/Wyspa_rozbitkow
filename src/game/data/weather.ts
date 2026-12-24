export type WeatherId = "sunny" | "cloudy" | "rain" | "storm";

export interface Weather {
  name: string;
  icon: string;
  /** Szansa w procentach w zwykły dzień. Suma wszystkich to 100. Burza ma swój dzień, patrz `STORM` i `stormDay`. */
  chance: number;
  /** Mnożnik utraty pragnienia. */
  thirstMod: number;
  /** Jednorazowo, gdy ta pogoda nadchodzi z nowym dniem. */
  thirstBonus: number;
  moveDamage: number;
  nightDamageWithoutShelter: number;
}

export const weathers: Record<WeatherId, Weather> = {
  sunny: { name: "Słonecznie", icon: "☀️", chance: 62, thirstMod: 1.2, thirstBonus: 0, moveDamage: 0, nightDamageWithoutShelter: 0 },
  cloudy: { name: "Pochmurno", icon: "☁️", chance: 26, thirstMod: 1, thirstBonus: 0, moveDamage: 0, nightDamageWithoutShelter: 0 },
  rain: { name: "Deszcz", icon: "🌧️", chance: 12, thirstMod: 0.5, thirstBonus: 15, moveDamage: 0, nightDamageWithoutShelter: 0 },
  storm: { name: "Burza", icon: "⛈️", chance: 0, thirstMod: 0.3, thirstBonus: 0, moveDamage: 5, nightDamageWithoutShelter: 10 },
};
