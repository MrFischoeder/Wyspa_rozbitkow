import { carcassOf } from "./data/carcasses";
import { layDown } from "./shooting";
import { bite, heldTool } from "./upkeep";
import { randomInt, armor, bagRoom, chance, damage, put, removeItem, useTool, type TurnResult } from "./effects";
import { creatures, FIGHT, FIST, lifeOf, type CreatureId } from "./data/creatures";
import { items, type ItemId } from "./data/items";
import { siteAt } from "./data/sites";
import { shooterFor, shooters, SHOOTING } from "./data/ranged";
import { placeKey, type GameState } from "./state";
import { takeTurn } from "./turn";

/** Stworzenie na mapie: numer liczony w heksie albo we wnętrzu. */
export interface Beast { id: number; kind: CreatureId; zone?: number; /** Gdzie stoi, żeby było wiadomo, gdzie padnie. */ at?: { x: number; y: number; z: number } }

const keyOf = (state: GameState, { zone }: Beast) => (state.site !== null ? placeKey(state) : zone ?? placeKey(state));
/** Ile zdrowia straciło już to stworzenie. */
export const hurtOf = (state: GameState, beast: Beast) => state.hunted[keyOf(state, beast)]?.find(({ id }) => id === beast.id)?.hurt ?? 0;
/** Zdrowie stworzenia w procentach. */
export const vigor = (state: GameState, beast: Beast) => { const life = lifeOf(beast.kind); return life ? Math.max(0, Math.ceil((1 - hurtOf(state, beast) / life.health) * 100)) : 100; };
/** Numery pokonanych stworzeń, które jeszcze nie wróciły w miejsce o tym kluczu. */
export const slainAt = (state: GameState, key: number, kindOf: (id: number) => CreatureId | undefined) =>
  (state.hunted[key] ?? []).filter(({ id, hurt }) => { const kind = kindOf(id); return hurt >= ((kind && lifeOf(kind)?.health) ?? Infinity); }).map(({ id }) => id);

/** Po ilu dniach w jaskini pojawia się nowy potwór w miejsce pokonanego. */
export const CAVE_BACK = [6, 10] as const;
/** Dzień, który nigdy nie przyjdzie. */
export const NEVER = 1_000_000;

/** Rodzaj ciosu: `heavy` to mocny cios po przytrzymaniu, a `ambush` cios z zaskoczenia. */
export interface Blow {
  heavy?: boolean;
  ambush?: boolean;
  /** Trafienie z daleka: czym i z jaką częścią pełnej siły. */
  shot?: { by: ItemId; pull: number; /** Pocisk, gdy to nie ten zwykły do tej broni. */ with?: ItemId };
}
/** Co ile sekund można uderzyć i o ile dalej sięga to, co jest w ręce. */
export const swingOf = (hand: ItemId | null) => (hand && items[hand].swing) || FIGHT.pause;
export const lungeOf = (hand: ItemId | null) => (hand && items[hand].lunge) || 0;

/** Unik: odskok, przy którym przez chwilę nic nie rani. Ruch robi świat. Kto nie ma sił, odskakuje bliżej (`weary`), ale odskoczyć może zawsze. */
export const dodge = (state: GameState): TurnResult => takeTurn(state, { stamina: Math.min(state.stamina, FIGHT.dodge.stamina) }, () => (state.sailing !== null ? "atSea" : undefined));

/** Zadaje ranę i rozlicza śmierć stworzenia. Fałsz oznacza, że nie ma już kogo ranić. */
export function wound(turn: TurnResult, beast: Beast, strength: number): boolean {
  const next = turn.state, threat = lifeOf(beast.kind);
  if (!threat || hurtOf(next, beast) >= threat.health) return false;
  const list = (next.hunted[keyOf(next, beast)] ??= []), known = list.find(({ id }) => id === beast.id), one = known ?? { id: beast.id, hurt: 0, day: 0 };
  if (!known) list.push(one);
  one.hurt += strength;
  one.day = next.day + 1;
  if (one.hurt < threat.health) { turn.events.push({ type: "creatureHit", kind: beast.kind, left: vigor(next, beast) }); return true; }
  // W przeszukanych podziemiach i wrakach nic nowego się nie pojawia. Wyjątkiem są jaskinie: z czasem wprowadzają się tam nowe potwory.
  const cave = next.site !== null && siteAt(next.site).kind === "cave";
  one.day = cave ? next.day + randomInt(turn, ...CAVE_BACK) : next.site !== null || next.dive ? NEVER : next.day + threat.returnDays;
  turn.events.push({ type: "creatureSlain", kind: beast.kind });
  // Duże zwierzę zostaje na ziemi. Trzeba je oprawić albo zanieść do obozu.
  const carcass = carcassOf(beast.kind);
  if (carcass && !next.dive) {
    const { x, y, z } = beast.at ?? { x: next.position?.x ?? 0, y: 0, z: next.position?.z ?? 0 };
    if (layDown(turn, { itemId: carcass, site: next.site, x, y, z, turn: (beast.id * 2.4) % 6 })) turn.events.push({ type: "carcassLeft", itemId: carcass });
  }
  for (const { id, chance: percent } of threat.loot) if (chance(turn, percent) && bagRoom(next, id) > 0) {
    put(next.inventory, id, 1);
    turn.events.push({ type: "itemFound", itemId: id, quantity: 1 });
  }
  return true;
}

/** Gracz uderza tym, co trzyma, albo pięścią. Rany groźnych stworzeń goją się do rana, a pokonane na lądzie wracają po kilku dniach. */
export function hitCreature(state: GameState, beast: Beast, { heavy = false, ambush = false, shot }: Blow = {}): TurnResult {
  // Zmęczony też się broni, tylko słabiej. Mocny cios wymaga sił.
  const threat = lifeOf(beast.kind), weary = !shot && !heavy && state.stamina < FIGHT.stamina;
  return takeTurn(state, shot ? { underwater: true } : { work: FIGHT.work, stamina: heavy ? FIGHT.heavyStamina : weary ? 0 : FIGHT.stamina, underwater: true }, (turn) => {
    if (state.carrying && !shot) return "handsFull";
    if (creatures[beast.kind].child) return "alreadyGathered";
    if (creatures[beast.kind].folk) {
      // Napaść na kogokolwiek z osady obraża całą osadę. Bezbronnych nie da się zranić: uciekają do chat.
      if (!turn.state.tribe.angry) { turn.state.tribe = { ...turn.state.tribe, trust: 0, met: true, angry: true }; turn.events.push({ type: "tribeAngered" }); }
      if (!threat) return;
    }
    if (!threat || hurtOf(state, beast) >= threat.health) return "alreadyGathered";
    const next = turn.state, weapon = next.hand, power = shot ? (shot.with ? shooterFor(shot.with)!.shooter : shooters[shot.by]!).power * shot.pull * (ambush ? SHOOTING.ambush : 1) : ((weapon && items[weapon].strike) || FIST) * (weary ? FIGHT.weary : 1) * bite(heldTool(next)?.condition ?? 100) * (heavy ? FIGHT.heavy : 1) * (ambush ? FIGHT.ambush : 1);
    if (!shot && weapon && items[weapon].strike && items[weapon].stack === 1) useTool(turn, weapon, heavy ? 2 : 1);
    // Kruche ostrze z muszli starcza na jeden cios.
    if (!shot && weapon === "shellBlade" && removeItem(turn, weapon, 1)) turn.events.push({ type: "toolBroke", itemId: weapon });
    if (ambush) turn.events.push({ type: "ambushed", kind: beast.kind });
    wound(turn, beast, randomInt(turn, Math.round(power * 0.8), Math.round(power * 1.2)));
  });
}

/** Stworzenie dosięgło gracza. Broń w ręce osłabia ranę. */
export function sufferBite(state: GameState, kind: CreatureId): TurnResult {
  const { threat } = creatures[kind];
  return takeTurn(state, { underwater: true }, (turn) => {
    if (!threat) return "alreadyGathered";
    const { hand, offhand } = turn.state, block = offhand && items[offhand].block, strength = randomInt(turn, threat.minDamage, threat.maxDamage);
    damage(turn, Math.max(1, Math.round(strength * (hand ? armor(hand) : 1) * (block ?? 1))), kind);
    // Tarcza zatrzymuje część ciosu i powoli się niszczy.
    if (offhand && block) useTool(turn, offhand, items[offhand].wear?.hit ?? 0);
  });
}
