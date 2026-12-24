import { walkable } from "./coupling";
import { LIGHT } from "./data/balance";
import type { HazardKind } from "./data/hazards";
import { items, type ItemId } from "./data/items";
import { shooters, SHOOTING, type Shooter } from "./data/ranged";
import { placeKey, type Dropped, type GameState } from "./state";
import { addItem, bagRoom, chance, countItem, put, removeItem, takeTurn, useTool, type TurnResult } from "./turn";

// Strzelanie i rzucanie. Lot pocisku liczy świat, a tu jest to, co ubywa, trafia i zostaje na ziemi.

/** Czy gracz stoi na pokładzie, z którego da się rzucać. Broń jest wtedy na lince i wraca do ręki. */
export function onBigRaft(state: GameState): boolean {
  const raft = state.sailing === null || state.dive ? undefined : state.boats[state.sailing];
  return raft !== undefined && walkable(raft);
}
/** Broń w ręce, z której da się teraz strzelić albo którą da się rzucić. */
export function readyShooter(state: GameState): Shooter | null {
  const shooter = state.hand && shooters[state.hand];
  if (!shooter || (state.sailing !== null && !state.dive && !onBigRaft(state)) || ((state.dive || state.swimming) && !shooter.water)) return null;
  return countItem(state, shooter.ammo) > 0 || (shooter.fire && state.light > 0) ? shooter : null;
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
  const shooter = state.hand ? shooters[state.hand] : undefined;
  return takeTurn(state, { work: 1, stamina: shooter?.stamina ?? 0, underwater: shooter?.water ?? false }, (turn) => {
    const { hand } = state;
    if (!shooter || !hand) return "cantHold";
    if (state.sailing !== null && !state.dive && !onBigRaft(state)) return "atSea";
    if (!readyShooter(state)) return "noAmmo";
    const { ammo, rope, fire, wear } = shooter;
    if (rope || (items[ammo].stack === 1 && onBigRaft(state))) return void turn.events.push({ type: "shot", itemId: ammo });
    if (fire) {
      // Zapalona pochodnia leci ta sama, a zgaszoną zapala się przed rzutem.
      const burns = Math.min(SHOOTING.burns, state.light > 0 ? state.light : LIGHT.torch);
      if (state.light > 0) turn.state.light = 0;
      else removeItem(turn, ammo, 1);
      return void turn.events.push({ type: "shot", itemId: ammo, burns });
    }
    if (items[ammo].stack > 1) removeItem(turn, ammo, 1);
    if (items[ammo].stack === 1) {
      // Rzucona broń zabiera ze sobą swoje zużycie.
      const [slot] = turn.state.inventory.splice(turn.state.inventory.findIndex(({ id }) => id === ammo), 1);
      turn.events.push({ type: "shot", itemId: ammo, ...(slot?.wear !== undefined && { wear: slot.wear }) });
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
export function layDown({ state }: TurnResult, one: Dropped): boolean {
  const { itemId, site, x, y, z, quantity = 1 } = one;
  const pile = items[itemId].stack > 1 ? state.dropped.findIndex((o) => o.quantity !== undefined && o.itemId === itemId && o.site === site && Math.hypot(o.x - x, o.z - z) < 1.5 && Math.abs(o.y - y) < 1) : -1;
  if (pile >= 0) { state.dropped = state.dropped.map((o, i) => (i === pile ? { ...o, quantity: o.quantity! + quantity } : o)); return true; }
  if (state.dropped.filter((o) => o.quantity !== undefined).length >= SHOOTING.laid) return false;
  state.dropped = [...state.dropped, { ...one, quantity }];
  return true;
}
/** Najbliższa rzecz położona na ziemi, którą gracz może podnieść przyciskiem. */
export function laidNear({ position, dropped, site, sailing, swimming }: GameState, y: number): number {
  if (!position || sailing !== null || swimming) return -1;
  let best = -1, away: number = SHOOTING.reach;
  dropped.forEach((one, i) => {
    const d = Math.hypot(one.x - position.x, one.z - position.z);
    if (one.quantity !== undefined && one.site === site && d < away && Math.abs(one.y - y) < 2) { best = i; away = d; }
  });
  return best;
}

/** Pocisk spadł. `lost` oznacza głęboką wodę, a `struck`, że trafił w stworzenie. */
export function landShot(state: GameState, shot: Dropped, { lost = false, struck = false } = {}): TurnResult {
  return takeTurn(state, { underwater: true }, (turn) => {
    const { itemId } = shot, shooter = Object.values(shooters).find(({ ammo }) => ammo === itemId)!, single = items[itemId].stack === 1;
    if (shooter.rope) return void (struck && useTool(turn, itemId, items[itemId].wear?.hit ?? 0));
    if (single && onBigRaft(state)) return void useTool(turn, itemId, struck ? items[itemId].wear?.hit ?? 0 : 1);
    if (lost) return void turn.events.push({ type: "shotLost", itemId });
    const one: Dropped = { ...shot };
    if (single) {
      one.wear = (shot.wear ?? 0) + (struck ? items[itemId].wear?.hit ?? 0 : 1);
      if (one.wear >= 100) return void turn.events.push({ type: "toolBroke", itemId });
    } else if (!shooter.fire && !chance(turn, shooter.lasts)) return void turn.events.push({ type: "shotBroke", itemId });
    leaveShot(turn.state, one);
  });
}

/** Numer rzeczy pod nogami, którą gracz może podnieść. Płonącej pochodni się nie podnosi. */
export function lyingNear(state: GameState, y: number): number {
  const { position, dropped, site } = state;
  if (!position || state.sailing !== null || state.swimming) return -1;
  return dropped.findIndex((one) => one.site === site && !one.burns && one.quantity === undefined && Math.hypot(one.x - position.x, one.z - position.z) < SHOOTING.pick && Math.abs(one.y - y) < 2 && bagRoom(state, one.itemId) > 0);
}

/** Podnosi rzecz po strzale. Rzucona broń wraca od razu do pustej ręki. */
export function pickUp(state: GameState, index: number): TurnResult {
  return takeTurn(state, {}, (turn) => {
    const one = state.dropped[index];
    if (!one || one.site !== state.site) return "missingItem";
    const quantity = Math.min(one.quantity ?? 1, bagRoom(state, one.itemId)), left = (one.quantity ?? 1) - quantity;
    if (quantity < 1) return "inventoryFull";
    if (one.wear !== undefined) turn.state.inventory.push({ id: one.itemId, quantity: 1, wear: one.wear });
    else put(turn.state.inventory, one.itemId, quantity);
    // Czego gracz nie uniesie, to dalej leży.
    if (left > 0) turn.state.dropped[index] = { ...one, quantity: left };
    else turn.state.dropped.splice(index, 1);
    if (one.quantity === undefined && !turn.state.hand && shooters[one.itemId]) turn.state.hand = one.itemId;
    turn.events.push({ type: "itemFound", itemId: one.itemId, quantity });
  });
}

/** Ryby, które zostają po trafionych drapieżnikach pod wodą. */
const catches: Partial<Record<HazardKind, number>> = { barracuda: 1, moray: 1, shark: 2 };
/** Harpun trafił zwierzę pod wodą. Nie wróci, tak samo jak po ugryzieniu. */
export function harpoonHazard(state: GameState, { id, kind }: { id: number; kind: HazardKind }): TurnResult {
  return takeTurn(state, { underwater: true }, (turn) => {
    const key = placeKey(state), taken = state.gathered[key] ?? [], fish = Math.min(catches[kind] ?? 0, bagRoom(state, "fish"));
    if (taken.includes(id)) return "alreadyGathered";
    turn.state.gathered[key] = [...taken, id];
    turn.events.push({ type: "hazardSlain", kind });
    if (fish > 0 && addItem(turn, "fish", fish)) turn.events.push({ type: "itemFound", itemId: "fish", quantity: fish });
  });
}
