import { BoxGeometry, type BufferGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, TorusGeometry } from "three";
import type { ItemId } from "../game/data/items";
import { palette as c } from "../world/palette";
import { merge, part } from "./mesh";
import { gourdAt } from "./plants";
import { meshy } from "./meshy";
import { inFist } from "./packs";

// Wszystko, co można trzymać w dłoni, a co nie jest bronią ani narzędziem: jedzenie, materiały i drobiazgi.
// Układ jak przy broni: dłoń jest w punkcie [0, -0.64, 0], a przód to dodatnie z.

type Parts = BufferGeometry[];
const Y = -0.64, FLAT: [number, number, number] = [Math.PI / 2, 0, 0];
const ball = (size: number, color: number, scale: [number, number, number] = [1, 1, 1], at: [number, number, number] = [0, Y, 0.06]) => part(new IcosahedronGeometry(size, 1), color, { at, scale });
const rod = (length: number, thick: number, color: number, x = 0, y = 0, z = 0.1) => part(new CylinderGeometry(thick, thick, length, 6), color, { at: [x, Y + y, z], rotate: FLAT });
const block = (size: [number, number, number], color: number, at: [number, number, number] = [0, 0, 0.08]) => part(new BoxGeometry(...size), color, { at: [at[0], Y + at[1], at[2]] });
const dots = (color: number, size = 0.035) => [0, 1, 2, 3, 4, 5].map((i) => ball(size, color, [1, 1, 1], [Math.sin(i * 2.2) * 0.05, Y + (i % 2 ? 0.035 : -0.015), 0.06 + Math.cos(i * 2.2) * 0.05]));
const greens = (color: number) => [-0.35, 0, 0.35].map((turn, i) => part(new ConeGeometry(0.05, 0.26, 4), color, { at: [turn * 0.16, Y + i * 0.01, 0.16], rotate: [Math.PI / 2, 0, -turn], scale: [1, 1, 0.3] }));
const bowl = (food: number) => [part(new CylinderGeometry(0.13, 0.07, 0.1, 9), c.clay, { at: [0, Y + 0.03, 0.12] }), part(new CylinderGeometry(0.115, 0.115, 0.02, 9), food, { at: [0, Y + 0.08, 0.12] })];
const jar = (inside: number, lid: number = c.trunkDark) => [part(new CylinderGeometry(0.065, 0.06, 0.17, 8), inside, { at: [0, Y + 0.03, 0.06] }), part(new CylinderGeometry(0.05, 0.055, 0.04, 8), lid, { at: [0, Y + 0.13, 0.06] })];
const fish = (color: number) => [ball(0.09, color, [0.45, 0.8, 1.9], [0, Y, 0.12]), part(new ConeGeometry(0.075, 0.12, 4), color, { at: [0, Y, -0.09], rotate: FLAT, scale: [0.3, 1, 1] })];
const slab = (color: number) => [ball(0.1, color, [0.9, 0.5, 1.4], [0, Y, 0.1]), rod(0.12, 0.018, c.bone, 0, 0, -0.06)];
const coil = (color: number) => [0, 1].map((i) => part(new TorusGeometry(0.085, 0.022, 5, 10), color, { at: [i * 0.035 - 0.018, Y, 0.08], rotate: [0, Math.PI / 2, 0] }));
const roll = (color: number) => [part(new CylinderGeometry(0.06, 0.06, 0.34, 8), color, { at: [0, Y, 0.06], rotate: [0, 0, Math.PI / 2] }), part(new CylinderGeometry(0.064, 0.064, 0.03, 8), c.hat, { at: [0, Y, 0.06], rotate: [0, 0, Math.PI / 2] })];
const strips = (color: number) => [-1, 0, 1].map((i) => rod(0.42, 0.014, color, i * 0.028, (i % 2) * 0.015, 0.08));
const lump = (color: number) => [ball(0.095, color, [1, 0.8, 1.1], [0, Y, 0.08])];
const parcel = (color: number) => [block([0.17, 0.11, 0.2], color), block([0.176, 0.114, 0.03], c.hat)];
const gadget = (color: number, light: number) => [block([0.15, 0.08, 0.2], color), block([0.08, 0.02, 0.06], light, [0, 0.045, 0.12])];

/** Worek na wodę: miękki brzusiec, wiązana szyjka i pasek. */
const skin = (color: number) => [ball(0.13, color, [0.75, 1.15, 1], [0, Y - 0.02, 0.1]), part(new CylinderGeometry(0.028, 0.055, 0.1, 6), color, { at: [0, Y + 0.16, 0.1] }), part(new CylinderGeometry(0.036, 0.036, 0.02, 6), c.thatch, { at: [0, Y + 0.17, 0.1] }), part(new TorusGeometry(0.14, 0.01, 4, 10), c.trunkDark, { at: [0, Y + 0.06, 0.1], rotate: [0, Math.PI / 2, 0] })];

const shapes: Partial<Record<ItemId, () => Parts>> = {
  gourd: () => gourdAt(0, Y, 0.02, 0, 0.62), gourdFlask: () => [...gourdAt(0, Y, 0.02, 0, 0.62).slice(0, 2), part(new CylinderGeometry(0.022, 0.022, 0.05, 6), c.trunkDark, { at: [0, Y, 0.22], rotate: [Math.PI / 2, 0, 0] })],
  sack: () => inFist("sack"), diveBag: () => inFist("diveBag"),
  waterskin: () => skin(c.hide), sealedSkin: () => skin(c.hideDark),
  coconut: () => [meshy("nut", { at: [0, Y, 0.1], scale: 0.32 })], coconutCup: () => [part(new CylinderGeometry(0.11, 0.06, 0.1, 8), c.trunk, { at: [0, Y, 0.1] })],
  banana: () => [-1, 0, 1].map((i) => part(new CylinderGeometry(0.022, 0.028, 0.22, 5), c.banana, { at: [i * 0.04, Y, 0.1], rotate: [Math.PI / 2 + 0.25, i * 0.25, 0] })),
  mango: () => [ball(0.08, c.mango, [0.9, 0.9, 1.25])], sweetPotato: () => [ball(0.065, c.rust, [0.8, 0.8, 1.7], [0, Y, 0.08])], bakedPotato: () => [ball(0.065, c.trunkDark, [0.8, 0.8, 1.7], [0, Y, 0.08])],
  pineapple: () => [ball(0.095, c.mango, [0.85, 0.85, 1.25], [0, Y, 0.1]), part(new ConeGeometry(0.06, 0.16, 5), c.nutGreen, { at: [0, Y, 0.29], rotate: FLAT })],
  corn: () => [rod(0.24, 0.032, c.banana), rod(0.12, 0.04, c.nutGreen, 0, 0, 0)], roastedCorn: () => [rod(0.24, 0.032, c.rust), rod(0.12, 0.012, c.trunk, 0, 0, -0.04)],
  berries: () => dots(c.berry), redBerries: () => dots(c.flag), darkBerries: () => dots(c.obsidian), driedFruit: () => dots(c.rust), pearl: () => [ball(0.035, c.sail)], salt: () => dots(c.sail, 0.03), gold: () => dots(c.tank, 0.028), nails: () => strips(c.iron),
  ...Object.fromEntries((["bolete", "amanita"] as const).map((id) => [id, () => [rod(0.12, 0.025, c.bone, 0, 0, 0.04), part(new ConeGeometry(0.08, 0.07, 8), id === "amanita" ? c.flag : c.trunkDark, { at: [0, Y, 0.13], rotate: FLAT })]])),
  reishi: () => [part(new CylinderGeometry(0.1, 0.07, 0.04, 9), c.rust, { at: [0, Y, 0.1] }), part(new CylinderGeometry(0.105, 0.1, 0.014, 9), c.bone, { at: [0, Y - 0.012, 0.1] })],
  mooncap: () => [rod(0.13, 0.02, c.bone, 0, 0, 0.04), part(new ConeGeometry(0.075, 0.09, 8), c.tank, { at: [0, Y, 0.14], rotate: FLAT })],
  fish: () => fish(c.barracuda), cookedFish: () => fish(c.rust), smokedFish: () => fish(c.trunkDark), saltedFish: () => fish(c.boneDark),
  lobster: () => fish(c.crab), cookedLobster: () => fish(c.flag),
  meat: () => slab(c.crab), roastMeat: () => slab(c.rust), smokedMeat: () => slab(c.trunkDark), saltedMeat: () => slab(c.boneDark),
  // Surowe jedzenie nabite na zaostrzony patyk: trzyma się za drugi koniec.
  ...Object.fromEntries(([["fishOnStick", () => ball(0.09, c.barracuda, [0.45, 0.8, 1.9], [0, Y, 0.42])], ["lobsterOnStick", () => ball(0.09, c.crab, [0.6, 0.7, 1.8], [0, Y, 0.42])], ["meatOnStick", () => ball(0.1, c.crab, [0.9, 0.6, 1.4], [0, Y, 0.42])], ["potatoOnStick", () => ball(0.065, c.rust, [0.9, 0.9, 1.6], [0, Y, 0.42])], ["cornOnStick", () => rod(0.24, 0.035, c.banana, 0, 0, 0.42)]] as const).map(([id, food]) => [id, () => [rod(0.85, 0.014, c.trunk, 0, 0, 0.16), food()]])),
  rawSkewer: () => [rod(0.85, 0.012, c.trunk, 0, 0, 0.16), ...[0.3, 0.38, 0.46].map((z, i) => ball(0.045, i === 1 ? c.nutGreen : c.crab, [1, 1, 1], [0, Y, z]))],
  skewers: () => [rod(0.44, 0.01, c.trunk), ...[0.08, 0.16, 0.24].map((z, i) => ball(0.045, i === 1 ? c.mango : c.rust, [1, 1, 1], [0, Y, z]))],
  cornBread: () => [ball(0.1, c.banana, [1, 0.5, 1.2], [0, Y, 0.1])], burntMeal: () => lump(c.tar),
  jam: () => jar(c.berry), pickles: () => jar(c.nutGreen), pottedMeal: () => jar(c.rust), jar: () => jar(c.clay), cannedFood: () => [part(new CylinderGeometry(0.06, 0.06, 0.13, 9), c.iron, { at: [0, Y, 0.06] })],
  bottle: () => [part(new CylinderGeometry(0.05, 0.05, 0.2, 8), c.waterNear, { at: [0, Y + 0.03, 0.05] }), part(new CylinderGeometry(0.02, 0.045, 0.08, 8), c.waterNear, { at: [0, Y + 0.17, 0.05] })],
  pot: () => bowl(c.clay), bucket: () => [part(new CylinderGeometry(0.15, 0.11, 0.24, 9), c.iron, { at: [0, Y - 0.2, 0.02] }), part(new TorusGeometry(0.14, 0.008, 4, 10, Math.PI), c.iron, { at: [0, Y - 0.09, 0.02] })],
  canister: () => [block([0.13, 0.3, 0.24], c.rust, [0, -0.17, 0.02])], fuel: () => [block([0.13, 0.3, 0.24], c.flag, [0, -0.17, 0.02])],
  mint: () => greens(c.nutGreen), plantain: () => greens(c.meadow), aloe: () => greens(c.agave), guaco: () => greens(c.groveFloor), agave: () => greens(c.agave), leaf: () => greens(c.nutGreen),
  vine: () => coil(c.nutGreen), rope: () => coil(c.hat), twine: () => coil(c.straw), wire: () => coil(c.rust), cable: () => coil(c.tar), thread: () => coil(c.sail), sinew: () => coil(c.bone),
  fiber: () => strips(c.straw), shavings: () => strips(c.plankLight), branch: () => [rod(1, 0.03, c.trunkDark)], bamboo: () => [rod(1.1, 0.04, c.bamboo)], reed: () => strips(c.straw),
  arrow: () => [rod(0.75, 0.01, c.straw), rod(0.09, 0.022, c.rockDark, 0, 0, 0.5)], obsidianArrow: () => [rod(0.75, 0.01, c.straw), rod(0.09, 0.022, c.obsidianLight, 0, 0, 0.5)], bolt: () => [rod(0.42, 0.012, c.trunkDark), rod(0.08, 0.022, c.iron, 0, 0, 0.32)],
  wood: () => [rod(0.8, 0.09, c.trunk)], hardwood: () => [rod(0.8, 0.09, c.trunkDark)], plank: () => [block([0.16, 0.04, 0.95], c.plankLight)], bone: () => [rod(0.34, 0.022, c.bone), ball(0.04, c.bone, [1, 1, 1], [0, Y, 0.27]), ball(0.04, c.bone, [1, 1, 1], [0, Y, -0.07])],
  weave: () => roll(c.straw), canvas: () => roll(c.sail), sailcloth: () => roll(c.sail), bandage: () => roll(c.sail), herbBandage: () => roll(c.meadow), hide: () => roll(c.hide), rawHide: () => roll(c.crab), oldHide: () => roll(c.boneDark), scrapedHide: () => roll(c.bone), bark: () => roll(c.trunkDark), map: () => roll(c.bone),
  blade: () => [ball(0.075, c.rockDark, [0.35, 1, 1.5], [0, Y, 0.1])], obsidian: () => lump(c.obsidianLight), obsidianBlade: () => [ball(0.075, c.obsidianLight, [0.35, 1, 1.5], [0, Y, 0.1])], clay: () => lump(c.clay), resin: () => lump(c.mango), tar: () => lump(c.tar), latex: () => bowl(c.sail), rawRubber: () => lump(c.sail), rubber: () => lump(c.tar), crude: () => jar(c.tar), compost: () => lump(c.trunkDark), tinder: () => lump(c.boneDark),
  brick: () => [block([0.12, 0.08, 0.24], c.brickDark)], metal: () => [block([0.1, 0.06, 0.24], c.iron)], sheet: () => [block([0.3, 0.015, 0.34], c.iron, [0, 0, 0.16])], scrap: () => [block([0.16, 0.04, 0.2], c.rust)],
  medkit: () => [block([0.2, 0.14, 0.24], c.sail), block([0.206, 0.03, 0.1], c.flag), block([0.206, 0.1, 0.03], c.flag)],
  lighter: () => [block([0.03, 0.09, 0.045], c.flag, [0, 0.03, 0.05])], matches: () => [block([0.05, 0.025, 0.09], c.flag, [0, 0, 0.06])], battery: () => [rod(0.13, 0.03, c.tank)], needle: () => [rod(0.12, 0.006, c.bone)], fireSteel: () => [rod(0.14, 0.014, c.iron)],
  compass: () => [part(new CylinderGeometry(0.065, 0.065, 0.03, 10), c.tank, { at: [0, Y + 0.03, 0.1] }), part(new CylinderGeometry(0.052, 0.052, 0.012, 10), c.sail, { at: [0, Y + 0.048, 0.1] }), block([0.012, 0.008, 0.08], c.flag, [0, 0.058, 0.1])],
  pliers: () => [-1, 1].map((x) => part(new CylinderGeometry(0.012, 0.012, 0.26, 5), c.iron, { at: [0, Y, 0.1], rotate: [Math.PI / 2, 0, x * 0.18] })), wrench: () => [rod(0.28, 0.016, c.iron), block([0.07, 0.03, 0.05], c.iron, [0, 0, 0.26])],
  electronics: () => gadget(c.groveFloor, c.tank), brokenRadio: () => gadget(c.armyDark, c.rust), brokenCompressor: () => gadget(c.rust, c.iron), brokenPanel: () => gadget(c.obsidian, c.iron),
  airTank: () => [part(new CylinderGeometry(0.09, 0.09, 0.42, 9), c.tank, { at: [0, Y - 0.12, 0.02] })],
};
/** Kolor dania w misce. */
const dishes: Partial<Record<ItemId, number>> = { fruitSalad: c.mango, compote: c.berry, mintTea: c.nutGreen, mush: c.boneDark };
const medicines = new Set<ItemId>(["toadDrops", "strongBrew", "nightSalve", "elixir", "strongAntidote", "moonElixir", "poultice", "salve", "antidote", "pills", "balm"]);

/** Kształt rzeczy trzymanej w dłoni. Co nie ma własnego, jest daniem w misce, słoiczkiem z lekiem albo zawiniątkiem. */
export function createHandheld(id: ItemId, food: boolean): BufferGeometry {
  return merge(shapes[id]?.() ?? (medicines.has(id) ? jar(c.meadow) : food ? bowl(dishes[id] ?? c.rust) : parcel(c.sail)));
}
