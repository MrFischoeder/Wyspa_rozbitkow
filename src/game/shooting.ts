import { bagSlots, bagUsed } from "./effects";
import { makeOf } from "./data/upkeep";
import { isCanoe } from "./raftPlan";
import { HANDS, LIGHT } from "./data/balance";
import type { HazardKind } from "./data/hazards";
import { items, type ItemId } from "./data/items";
import { shooterFor, shooters, SHOOTING, upgraded, type Shooter } from "./data/ranged";
import { vessels, waters } from "./data/liquids";
import { placeKey, type Dropped, type GameState } from "./state";
import { inHand, setHand, sideOf } from "./hands";
import { pieceOf, addItem, bagRoom, countItem, put, removeItem, takeTurn, useTool, waterRoom, type TurnResult, type Water } from "./turn";

// Strzelanie i rzucanie. Lot pocisku liczy świat, a tu jest to, co ubywa, trafia i zostaje na ziemi.

/** Czy gracz stoi na tratwie, z której da się rzucać i strzelać. W dłubance się siedzi. Rzucona broń jest wtedy na lince i wraca do ręki. */
export function onRaft(state: GameState): boolean {
  const raft = state.sailing === null || state.dive ? undefined : state.boats[state.sailing];
  return raft !== undefined && !isCanoe(raft);
}
/** Czym gracz strzela albo rzuca: tym, co ma w prawej ręce, a gdy jest pusta, to pochodnią z lewej. */
export const throwerOf = (state: GameState): ItemId | null => state.hand ?? (state.offhand === "torch" ? "torch" : null);
/** Broń w ręce, z której da się teraz strzelić albo którą da się rzucić. */
export function readyShooter(state: GameState): Shooter | null {
  const by = throwerOf(state), shooter = by && shooters[by];
  if (!shooter || state.carrying || (state.sailing !== null && !state.dive && !onRaft(state)) || ((state.dive || state.swimming) && !shooter.water)) return null;
  if (shooter.best && countItem(state, shooter.best.ammo) > 0) return upgraded(shooter);
  return (shooter.fire ? state.light > 0 : countItem(state, shooter.ammo) > 0) ? shooter : null;
}

/** Broń z plecaka, po którą da się sięgnąć w wodzie, gdy w ręce jest coś, co tam nie działa. */
export function waterWeapon(state: GameState): ItemId | null {
  if ((!state.swimming && !state.dive) || readyShooter(state)) return null;
  return (["speargun", "harpoon"] as const).find((id) => countItem(state, id) > 0) ?? null;
}

/** Siła i prędkość strzału zależą od naciągu od 0 do 1. */
export const pullOf = (draw: number) => SHOOTING.weak + (1 - SHOOTING.weak) * Math.min(1, Math.max(0, draw));

/** Strzał albo rzut. Zdarzenie `shot` mówi, co poleciało. */
export function shoot(state: GameState): TurnResult {
  const hand = throwerOf(state), shooter = hand ? shooters[hand] : undefined;
  return takeTurn(state, { work: 1, stamina: shooter?.stamina ?? 0, underwater: shooter?.water ?? false }, (turn) => {
    if (!shooter || !hand) return "cantHold";
    if (state.carrying) return "handsFull";
    if (state.sailing !== null && !state.dive && !onRaft(state)) return "atSea";
    const ready = readyShooter(state);
    if (!ready) return "noAmmo";
    const { ammo, rope, fire, wear } = ready;
    if (rope || (items[ammo].stack === 1 && onRaft(state))) return void turn.events.push({ type: "shot", itemId: ammo });
    if (fire) {
      // Leci zapalona pochodnia, a następną gracz odpala od niej tuż przed rzutem.
      const burns = state.light;
      turn.state.light = removeItem(turn, ammo, 1) ? LIGHT.torch : 0;
      return void turn.events.push({ type: "shot", itemId: ammo, burns });
    }
    if (items[ammo].stack > 1) removeItem(turn, ammo, 1);
    if (items[ammo].stack === 1) {
      // Rzucona broń zabiera ze sobą swoje zużycie.
      const [slot] = turn.state.inventory.splice(turn.state.inventory.indexOf(pieceOf(turn.state.inventory, ammo, true)!), 1);
      turn.events.push({ type: "shot", itemId: ammo, ...(slot?.wear !== undefined && { wear: slot.wear }), ...(slot?.make && { make: slot.make }) });
      return;
    }
    turn.events.push({ type: "shot", itemId: ammo });
    if (wear) useTool(turn, hand, wear);
  });
}

/** Zostawia pocisk na ziemi. Gdy leży ich za dużo, przepada najstarszy, ale nigdy rzeczy wyrzucone z plecaka. */
export function leaveShot(state: GameState, shot: Dropped): void {
  const old = state.dropped.filter(({ quantity }) => quantity === undefined).length >= SHOOTING.lying ? state.dropped.findIndex(({ quantity }) => quantity === undefined) : -1;
  state.dropped = [...state.dropped.filter((_, i) => i !== old), shot];
}
/** Kładzie rzeczy z plecaka na ziemi. Takie same leżące obok układa na jednym stosie. Zwraca false, gdy leży już za dużo. */
export function layDown({ state }: TurnResult, one: Dropped, apart = false): boolean {
  const { itemId, site, x, y, z, quantity = 1 } = one;
  const loose = state.dropped.filter((o) => o.quantity !== undefined).length, pile = items[itemId].stack > 1 && !(apart && loose < SHOOTING.loose) ? state.dropped.findIndex((o) => o.quantity !== undefined && o.itemId === itemId && o.site === site && Math.hypot(o.x - x, o.z - z) < 1.5 && Math.abs(o.y - y) < 1) : -1;
  if (pile >= 0) { state.dropped = state.dropped.map((o, i) => (i === pile ? { ...o, quantity: o.quantity! + quantity, ...((o.old ?? 0) + (one.old ?? 0) > 0 && { old: (o.old ?? 0) + (one.old ?? 0) }), ...((o.filled || one.filled) && { filled: { water: (o.filled?.water ?? 0) + (one.filled?.water ?? 0) } }) } : o)); return true; }
  if (loose >= SHOOTING.laid) return false;
  state.dropped = [...state.dropped, { ...one, quantity }];
  return true;
}
/** Miejsce pod nogami, które podaje świat, bo zasady nie znają wysokości ziemi. */
export interface Feet { x: number; y: number; z: number }
/**
 * Oddaje zrobioną rzecz: do plecaka, a czego nie zmieści, to kładzie przed graczem, więc robota nigdy się nie marnuje.
 * Zwraca false, gdy nie ma gdzie położyć: w wodzie, na tratwie, gdy na ziemi leży już za dużo, albo gdy to woda, która potrzebuje naczynia.
 */
export function handOver(turn: TurnResult, itemId: ItemId, quantity: number, feet?: Feet, wear?: number): boolean {
  // Lepsze narzędzie leży osobno, więc potrzebuje własnego miejsca.
  const { state } = turn, make = makeOf(itemId, wear), fits = make && bagUsed(state) >= bagSlots(state) ? 0 : Math.min(quantity, bagRoom(state, itemId)), left = quantity - fits;
  if (fits > 0) {
    addItem(turn, itemId, fits);
    if (wear !== undefined) state.inventory.filter(({ id }) => id === itemId).at(-1)!.wear = wear;
  }
  if (left <= 0) return true;
  if (state.sailing !== null || state.swimming || state.dive || !state.position || waters.includes(itemId)) return false;
  const { x, y, z } = feet ?? { ...state.position, y: 0 }, single = items[itemId].stack === 1;
  for (let i = 0; i < (single ? left : 1); i++) if (!layDown(turn, { itemId, site: state.site, x: x + i * 0.35, y, z, quantity: single ? 1 : left, ...(wear !== undefined && { wear }), ...(make && { make }) })) return false;
  turn.events.push({ type: "laidAtFeet", itemId, quantity: left });
  return true;
}
/** Najbliższa rzecz położona na ziemi albo leżąca na dnie, którą gracz może podnieść przyciskiem. */
export function laidNear(state: GameState, y: number): number {
  const { position, dropped, site, sailing, swimming, dive } = state, dry = (id: ItemId) => waters.includes(id) && waterRoom(state, id as Water) === 0;
  if (!position || sailing !== null || (swimming && !dive)) return -1;
  let best = -1, away = Infinity;
  dropped.forEach((one, i) => {
    const d = Math.hypot(one.x - position.x, one.z - position.z);
    // Wody z ziemi nie da się podnieść bez naczynia, więc najpierw bierze się naczynie.
    if (one.quantity !== undefined && !(dive && items[one.itemId].heavy) && !dry(one.itemId) && one.site === site && d < away && d < (items[one.itemId].heavy ? HANDS.reach : SHOOTING.reach) && Math.abs(one.y - y) < 2) { best = i; away = d; }
  });
  return best;
}

/** Pocisk spadł. `lost` oznacza miejsce, z którego nic nie wraca, a `struck`, że trafił w stworzenie. */
export function landShot(state: GameState, shot: Dropped, { lost = false, struck = false } = {}): TurnResult {
  return takeTurn(state, { underwater: true }, (turn) => {
    const { itemId } = shot, { shooter } = shooterFor(itemId)!, single = items[itemId].stack === 1;
    if (shooter.rope) return void (struck && useTool(turn, itemId, items[itemId].wear?.hit ?? 0));
    if (single && onRaft(state)) return void useTool(turn, itemId, struck ? items[itemId].wear?.hit ?? 0 : 1);
    if (lost) return void turn.events.push({ type: "shotLost", itemId });
    const one: Dropped = { ...shot };
    if (single) {
      one.wear = (shot.wear ?? 0) + (struck ? items[itemId].wear?.hit ?? 0 : 1);
      if (one.wear >= 100) return void turn.events.push({ type: "toolBroke", itemId });
    } else if (shooter.uses) {
      // Strzały są w kołczanie razem, więc liczy się zużycie wszystkich naraz: co któryś strzał pęka jedna.
      const used = (turn.state.shotWear[itemId] ?? 0) + 1, broke = used >= shooter.uses;
      turn.state.shotWear = { ...turn.state.shotWear, [itemId]: broke ? 0 : used };
      if (broke) return void turn.events.push({ type: "shotBroke", itemId });
    }
    leaveShot(turn.state, one);
  });
}

/**
 * Czy da się podnieść płonącą pochodnię. Kto niesie już inną zapaloną, zostaje z tą, która popali się dłużej, a drugą gasi i chowa,
 * o ile zostało z niej co najmniej pół. Bardziej wypalona leży i płonie dalej.
 */
const takesFire = (state: GameState, burns: number): boolean => !state.carrying && (state.light <= 0 || (Math.min(state.light, burns) >= LIGHT.torch / 2 && bagRoom(state, "torch") > 0));

/** Numer rzeczy pod nogami, którą gracz może podnieść. */
export function lyingNear(state: GameState, y: number): number {
  const { position, dropped, site } = state;
  if (!position || state.sailing !== null || (state.swimming && !state.dive)) return -1;
  return dropped.findIndex((one) => one.site === site && one.quantity === undefined && Math.hypot(one.x - position.x, one.z - position.z) < SHOOTING.pick && Math.abs(one.y - y) < 2 && (one.burns ? takesFire(state, one.burns) : bagRoom(state, one.itemId) > 0));
}

/** Wszystkie takie same rzeczy leżące obok, jako numery w `dropped`: odłamki głazu podnosi się garścią. */
export function handful({ dropped, position, site }: GameState, index: number): number[] {
  const one = dropped[index]!;
  if (one.quantity === undefined || items[one.itemId].stack === 1 || !position) return [index];
  return [index, ...dropped.flatMap((o, i) => (i !== index && o.quantity !== undefined && o.itemId === one.itemId && o.site === site && Math.hypot(o.x - position.x, o.z - position.z) < SHOOTING.reach && Math.abs(o.y - one.y) < 2 ? [i] : []))];
}
/** Podnosi rzecz z ziemi, a z drobiazgów wszystkie takie same obok. Rzucona broń wraca od razu do pustej ręki, a pień bierze się w obie. */
export function pickUp(state: GameState, index: number): TurnResult {
  return takeTurn(state, { underwater: state.dive !== null }, (turn) => {
    const one = state.dropped[index];
    if (!one || one.site !== state.site) return "missingItem";
    if (state.carrying) return "handsFull";
    // Pnia ani tuszy z dna nie da się wynieść.
    if (state.dive && items[one.itemId].heavy) return "swimming";
    if (one.burns) {
      if (!takesFire(state, one.burns)) return "inventoryFull";
      turn.state.dropped.splice(index, 1);
      if (state.light > 0) put(turn.state.inventory, "torch", 1);
      turn.state.light = Math.max(state.light, one.burns);
      // Wraca zapalona do lewej ręki, a gdy ta trzyma tarczę, czeka przy plecaku.
      turn.state.offhand ??= "torch";
      return void turn.events.push({ type: "itemFound", itemId: one.itemId, quantity: 1 });
    }
    if (items[one.itemId].heavy) {
      turn.state.dropped.splice(index, 1);
      turn.state.carrying = one.itemId;
      turn.state.hand = turn.state.offhand = null;
      return void turn.events.push({ type: "shouldered", itemId: one.itemId });
    }
    const all = handful(state, index), wet = waters.includes(one.itemId), side = sideOf(one.itemId);
    // Rzucona broń wraca do pustej ręki, więc nie potrzebuje miejsca w plecaku.
    const back = one.quantity === undefined && shooters[one.itemId] !== undefined && !inHand(state, side), room = Math.max(back ? 1 : 0, Math.min(bagRoom(state, one.itemId), wet ? waterRoom(state, one.itemId as Water) : Infinity));
    if (room < 1) return wet && waterRoom(state, one.itemId as Water) < 1 ? "needsVessel" : "inventoryFull";
    let taken = 0, old = 0;
    const poured = { water: 0, dirtyWater: 0 }, stays = new Map<number, Dropped["filled"]>();
    const left = new Map<number, number>();
    for (const i of all) { const have = state.dropped[i]!.quantity ?? 1, part = Math.min(have, room - taken); taken += part; old += Math.min(part, state.dropped[i]!.old ?? 0); left.set(i, have - part);
      // Z naczyniem podnosi się wodę, która w nim stoi.
      const { filled } = state.dropped[i]!, rest = { ...filled };
      let units = part;
      for (const kind of ["water", "dirtyWater"] as const) {
        const size = vessels[one.itemId] ?? 0, some = Math.min(units * size, rest[kind] ?? 0);
        if (some <= 0) continue;
        poured[kind] += some;
        units -= Math.ceil(some / size);
        if ((rest[kind]! -= some) <= 0) delete rest[kind];
      }
      if (filled) stays.set(i, Object.keys(rest).length ? rest : undefined);
    }
    if (one.wear !== undefined) turn.state.inventory.push({ id: one.itemId, quantity: 1, wear: one.wear, ...(one.make && { make: one.make }) });
    else put(turn.state.inventory, one.itemId, taken, old);
    // Czego gracz nie uniesie, to dalej leży.
    turn.state.dropped = turn.state.dropped.flatMap((o, i) => { const rest = left.get(i); return rest === undefined ? [o] : rest > 0 ? [{ ...o, ...(o.filled && { filled: stays.get(i) }), quantity: rest, ...(o.old !== undefined && { old: Math.max(0, o.old - ((o.quantity ?? 1) - rest)) }) }] : []; });
    for (const kind of ["water", "dirtyWater"] as const) if (poured[kind] > 0) put(turn.state.inventory, kind, poured[kind]);
    if (back) setHand(turn.state, side, one.itemId);
    turn.events.push({ type: "itemFound", itemId: one.itemId, quantity: taken });
  });
}
/** Kładzie na ziemi to, co gracz niesie w obu rękach. */
export function putDown(state: GameState, at: { x: number; y: number; z: number; turn?: number }): TurnResult {
  return takeTurn(state, { underwater: true }, (turn) => {
    const { carrying } = state;
    if (!carrying) return "missingItem";
    if (!layDown(turn, { itemId: carrying, site: state.site, ...at })) return "tooMuchLying";
    turn.state.carrying = null;
    turn.events.push({ type: "putDown", itemId: carrying });
  });
}
/** Trafiony brązowy kokos spada wcześniej, niż spadłby sam. */
export function knockNut(state: GameState, { id, zone }: { id: number; zone: number }, at: { x: number; y: number; z: number }): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const taken = state.gathered[zone] ?? [];
    if (taken.includes(id)) return "alreadyGathered";
    turn.state.gathered[zone] = [...taken, id];
    if (!layDown(turn, { itemId: "coconut", site: null, ...at }, true)) return "tooMuchLying";
    turn.events.push({ type: "nutKnocked" });
  });
}

/** Ryby, które zostają po trafionych drapieżnikach pod wodą. */
const catches: Partial<Record<HazardKind, number>> = { barracuda: 1, moray: 1, shark: 2 };
/** Harpun trafił zwierzę pod wodą. Nie wróci, tak samo jak po ugryzieniu. */
export function harpoonHazard(state: GameState, { id, kind, zone }: { id: number; kind: HazardKind; zone?: number }): TurnResult {
  return takeTurn(state, { underwater: true }, (turn) => {
    const key = zone ?? placeKey(state), taken = state.gathered[key] ?? [], fish = Math.min(catches[kind] ?? 0, bagRoom(state, "fish"));
    if (taken.includes(id)) return "alreadyGathered";
    turn.state.gathered[key] = [...taken, id];
    turn.events.push({ type: "hazardSlain", kind });
    if (fish > 0 && addItem(turn, "fish", fish)) turn.events.push({ type: "itemFound", itemId: "fish", quantity: fish });
  });
}
