export type WeatherId = "sunny" | "cloudy" | "rain" | "storm";

export interface Weather {
  name: string;
  icon: string;
  /** Szansa w procentach. Suma wszystkich to 100. */
  chance: number;
  /** Mnożnik nocnej utraty pragnienia. */
  thirstMod: number;
  /** Jednorazowo, gdy ta pogoda nadchodzi z nowym dniem. */
  thirstBonus: number;
  moveDamage: number;
  nightDamageWithoutShelter: number;
}

export const weathers: Record<WeatherId, Weather> = {
  sunny: { name: "Słonecznie", icon: "☀️", chance: 60, thirstMod: 1.2, thirstBonus: 0, moveDamage: 0, nightDamageWithoutShelter: 0 },
  cloudy: { name: "Pochmurno", icon: "☁️", chance: 25, thirstMod: 1, thirstBonus: 0, moveDamage: 0, nightDamageWithoutShelter: 0 },
  rain: { name: "Deszcz", icon: "🌧️", chance: 10, thirstMod: 0.5, thirstBonus: 15, moveDamage: 0, nightDamageWithoutShelter: 0 },
  storm: { name: "Burza", icon: "⛈️", chance: 5, thirstMod: 0.3, thirstBonus: 0, moveDamage: 5, nightDamageWithoutShelter: 10 },
};
