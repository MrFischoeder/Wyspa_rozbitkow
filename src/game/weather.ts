import { weathers, type WeatherId } from "./data/weather";
import { nextRandom } from "./rng";
import type { GameState } from "./state";

/** Pogoda na jutro. Burza przychodzi w swoim dniu, a dzień przed nią zawsze się chmurzy. */
export function nextWeather({ rng, day, stormDay }: Pick<GameState, "rng" | "day" | "stormDay">): { weather: WeatherId; rng: number } {
  const roll = rollWeather(rng);
  return day + 1 >= stormDay ? { ...roll, weather: "storm" } : day + 2 === stormDay ? { ...roll, weather: "cloudy" } : roll;
}

export function rollWeather(rng: number): { weather: WeatherId; rng: number } {
  const roll = nextRandom(rng);
  let left = roll.value * 100;
  for (const id of Object.keys(weathers) as WeatherId[]) {
    left -= weathers[id].chance;
    if (left < 0) return { weather: id, rng: roll.state };
  }
  return { weather: "sunny", rng: roll.state };
}
