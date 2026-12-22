import { weathers, type WeatherId } from "./data/weather";
import { nextRandom } from "./rng";

export function rollWeather(rng: number): { weather: WeatherId; rng: number } {
  const roll = nextRandom(rng);
  let left = roll.value * 100;
  for (const id of Object.keys(weathers) as WeatherId[]) {
    left -= weathers[id].chance;
    if (left < 0) return { weather: id, rng: roll.state };
  }
  return { weather: "sunny", rng: roll.state };
}
