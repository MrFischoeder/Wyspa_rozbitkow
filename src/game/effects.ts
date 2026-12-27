import { makeOf, type Make } from "./data/upkeep";
import type { FireSource } from "./fire";
import { tanksOn } from "./air";
import { ailmentOf, fallIll } from "./ailments";
import { vessels, waters } from "./data/liquids";
import type { PreyId, TrapId } from "./data/traps";
import { armourSlots, protection, biteLeft, pocketsOf } from "./armour";
import type { PageId } from "./data/story";
import type { NodeKind } from "./data/nodes";
import type { MilestoneId } from "./data/milestones";
import type { CropId } from "./data/crops";
import { HANDS, BUNK, CAMP_RANGE, CLOCK, MAX_STAT, SLOTS, TRIAL } from "./data/balance";
import type { AnimalId } from "./data/animals";
import type { CreatureId } from "./data/creatures";
import type { HazardKind } from "./data/hazards";
import { isSmall, type Ailment, items, type ItemId } from "./data/items";
import type { BuildingId } from "./data/recipes";
import { stores, type StoreKind } from "./data/stores";
import type { WeatherId } from "./data/weather";
import { coverAt, type Cover } from "./joining";
import { cellUnder, madeOf } from "./plan";
import { cargoSlots, hasCabin } from "./raftPlan";
import { nextRandom } from "./rng";
import type { LockId } from "./data/locks";
import type { Bin, GameState, InventorySlot, Place } from "./state";

// Zdarzenia i drobne zmiany stanu, z których składają się akcje.

export type Rejection =
  | "tribalLand" | "tribeAngry" | "giftToday" | "fedToday" | "weaponOut" | "noTrust" | "notFriend" | "tooPoor" | "soldOut" | "emptyPurse" | "needsGranary" | "needsRoof" | "needsBed" | "needsStock" | "oneGranary"
  | "gameOver" | "notWorn" | "tooHungry" | "tooThirsty" | "tooTired" | "noFreshWater" | "missingItem" | "notFood"
  | "missingMaterials" | "furnaceCold" | "stillBurning" | "needsCampfire" | "needsRing" | "needsVesselInBox" | "holdVessel" | "emptyVessel" | "needsEmptyVessel" | "dirtyWater" | "needsSpit" | "needsSkewer" | "noKettle" | "potFull" | "potBusy" | "needsFuel" | "fireFull" | "needsWaterHole" | "needsDugWell" | "needsWorkshop" | "needsLoom" | "needsDecorticator" | "needsTailor" | "needsKiln" | "needsKitchen" | "needsDryer" | "needsTripod" | "needsOven" | "collectorEmpty" | "needsComposter" | "needsForge" | "needsRefinery" | "needsPot" | "needsVessel" | "needsCanister" | "wrongLiquid" | "needsWrench" | "needsPliers" | "needsSpear" | "noPower" | "weakPower" | "needsMast" | "needsGirders" | "raftTooWide" | "needsSeaWater" | "needsRope" | "towFull" | "stillTowing" | "noAmmo" | "needsWater" | "wellEmpty" | "alreadyBuilt" | "inventoryFull"
  | "foodWouldSpoil" | "notOnBeach" | "farFromBoat" | "alreadyGathered" | "boatHasEnough"
  | "needsFire" | "needsKindling" | "tooWetForFire"
  | "canoeAlone" | "needsCup" | "sapSlow" | "missingTools" | "needsAxe" | "needsKnife" | "needsShovel" | "needsPickaxe" | "needsHammer" | "raftUnfinished" | "notOceanGoing" | "needsProvisions" | "boatDamaged" | "atSea" | "notAtSea"
  | "underwater" | "tooDeep" | "roughSea"
  | "notHere" | "badPlan" | "farFromHouse" | "insideSite" | "tooDark" | "noFuel" | "noTanks" | "tanksFull" | "compressorDry" | "liftDead" | "hatchBolted" | "needsKey" | "needsCode" | "swimming" | "cantHold" | "unknownRecipe"
  | "farFromStore" | "storeFull" | "storeNotEmpty" | "backpackInUse" | "tooMuchLying" | "handsFull" | "wrongHand" | "cantSling" | "packInTheWay" | "tanksOnBack" | "tooMuchForTank" | "binFull";

export type DamageCause = HazardKind | CreatureId | "dark" | "sea" | "drowning" | "worn" | "eruption" | "animal" | "storm" | "hunger" | "thirst";

/** Co się wydarzyło. Grafika i interfejs tylko na to reagują. */
export type GameEvent =
  | { type: "actionRejected"; reason: Rejection }
  | { type: "tribeTrust"; why: "greeting" | "gift"; gained: number }
  | { type: "bought"; itemId: ItemId; quantity: number }
  | { type: "sold"; itemId: ItemId; coins: number }
  | { type: "captiveFreed" | "crewJoined"; who: number }
  | { type: "crewLeft"; who: number; asked?: true }
  | { type: "raidSighted"; size: number; minutes: number; runaway?: number }
  | { type: "raidLanded"; size: number; runaway?: number }
  | { type: "runawaySaved"; who: number; stays: boolean }
  | { type: "runawayLost"; who: number }
  | { type: "raidLoot"; itemId: ItemId; quantity: number }
  | { type: "raidOver"; won: boolean; stolen: InventorySlot[] }
  | { type: "raidReport"; stolen: InventorySlot[] }
  | { type: "fenceBroken" | "fenceMended"; id: "palisade" | "gate" }
  | { type: "bedGiven"; who: number }
  | { type: "crewSulks"; who: number; why: "food" | "roof" | "bed"; left: number }
  | { type: "tribeFriend" | "tribeFed" | "tribeAngered" | "tribePeace" }
  /** Gracz przeszedł na inny heks. Nic to nie kosztuje. */
  | { type: "moved"; from: number; to: number; firstVisit: boolean }
  | { type: "siteEntered"; site: number }
  | { type: "siteLeft"; site: number }
  | { type: "keyFound" | "gateOpened"; lock: LockId }
  | { type: "generatorStarted" | "hatchOpened" | "hintFound" | "tabletsRead" | "heartFound" | "heartReturned" }
  | { type: "pageFound"; page: PageId }
  /** Zapala się następna pochodnia. */
  | { type: "torchLit"; left: number; source?: FireSource }
  | { type: "fireLit"; source: FireSource }
  | { type: "torchCold" }
  | { type: "batteryLoaded"; left: number }
  /** Woda zgasiła pochodnię. */
  | { type: "torchSoaked" }
  /** Drewno się wypaliło albo dogasa. `near`: gracz jest obok. */
  | { type: "fireOut" | "fireLow"; near: boolean }
  | { type: "fireFed"; itemId: ItemId; minutes: number }
  /** Pomocnik dołożył drewna albo rozpalił ogień. */
  | { type: "fireTended" }
  | { type: "slung"; itemId: ItemId; on: boolean }
  | { type: "held"; itemId: ItemId | null; make?: Make; side: "right" | "left" }
  | { type: "shot"; itemId: ItemId; wear?: number; make?: Make; burns?: number }
  | { type: "shotLost" | "shotBroke"; itemId: ItemId }
  | { type: "hazardSlain"; kind: HazardKind }
  | { type: "lightLow"; minutes: number; flashlight?: true }
  | { type: "lightOut" }
  /** Latarka bez baterii. */
  | { type: "flashlightDead" }
  | { type: "itemFound"; itemId: ItemId; quantity: number; regrowDays?: number; /** Nowa wyrośnie gdzie indziej. */ roams?: true }
  | { type: "nothingFound" }
  | { type: "ambushed"; kind: CreatureId }
  /** Danie w garnku doszło. */
  | { type: "potReady"; itemId: ItemId; near: boolean }
  | { type: "cooked"; itemId: ItemId; quantity: number; quality: "good" | "best" | "burnt" }
  | { type: "fishLost"; tool: ItemId; /** Nic nie brało. */ nothing?: true }
  | { type: "foodSpoiled"; itemId: ItemId; quantity: number; /** Zepsuło się w pojemniku, a nie przy graczu. */ stored?: boolean }
  | { type: "foodRegrown"; zones: number[] }
  | { type: "stormBrewing" }
  /** Drzewo albo głaz: rzeczy leżą na ziemi. */
  /** Połamany młody krzak, z którego nic nie ma. */
  | { type: "sproutBroken" }
  | { type: "spilled"; from: NodeKind; items: Partial<Record<ItemId, number>> }
  | { type: "nutKnocked" }
  | { type: "hidesRot"; going: number; gone: number }
  | { type: "hidesHung"; count: number }
  | { type: "carcassLeft"; itemId: ItemId }
  | { type: "shouldered"; itemId: ItemId }
  | { type: "putDown"; itemId: ItemId }
  | { type: "stormPassed" }
  | { type: "crateGone"; /** Ile rzeczy i pojemników leżało w strefie kontenera. */ lost: number }
  | { type: "drank"; thirst: number }
  /** Kanister wlany do baku. */
  | { type: "refueled"; left: number }
  | { type: "fuelOut" }
  | { type: "radioHeard"; weather: WeatherId; first: boolean }
  | { type: "planted"; kind: CropId; compost: boolean }
  | { type: "bedsWatered"; count: number }
  | { type: "trapSprung"; trap: TrapId; prey: PreyId }
  | { type: "trapBaited"; trap: TrapId; bait: ItemId }
  | { type: "trapMended"; trap: TrapId }
  /** Zrobiona rzecz nie zmieściła się w plecaku i leży przed graczem. */
  | { type: "laidAtFeet"; itemId: ItemId; quantity: number }
  | { type: "itemDropped"; itemId: ItemId; quantity: number; /** Woda w położonym naczyniu. */ filled?: Filling; /** Wpadło do wody. */ lost?: true; /** Opada na dno i tam zostanie. */ sunk?: true; /** Wylane na ziemię. */ poured?: true }
  | { type: "consumed"; itemId: ItemId }
  | { type: "milestoneReached"; id: MilestoneId }
  | { type: "itemCrafted"; itemId: ItemId; make?: Make; quantity: number }
  | { type: "dressed"; itemId: ItemId; on: boolean }
  /** Narzędzie zużyło się do końca i przepadło. */
  | { type: "toolBroke"; itemId: ItemId }
  /** Narzędzie wytrzyma już tylko kilka użyć. */
  | { type: "toolWorn"; itemId: ItemId }
  /** Narzędzie naostrzone kamieniem albo naprawione w warsztacie. */
  | { type: "toolMended"; itemId: ItemId; make?: Make; condition: number; honed: boolean }
  | { type: "buildingBuilt"; buildingId: BuildingId; zone: number }
  | { type: "buildingFolded" | "buildingMoved"; buildingId: BuildingId }
  | { type: "storeBuilt"; kind: StoreKind }
  /** Plecak zdjęty razem z zawartością albo założony, czasem w zamian za poprzedni. */
  | { type: "packOff"; kind: StoreKind; /** Zdjęty, żeby zrobić miejsce na butle. */ forTanks?: true; /** Leży na pokładzie tratwy. */ deck?: true }
  | { type: "packOn"; kind: StoreKind; swapped: boolean }
  | { type: "buildingTaken"; buildingId: BuildingId; returned: { id: ItemId; quantity: number }[] }
  | { type: "storeTaken"; kind: StoreKind; returned: { id: ItemId; quantity: number }[] }
  | { type: "itemsMoved"; into: "store" | "bag"; moved: { id: ItemId; quantity: number }[] }
  | { type: "housePlanned" }
  | { type: "housePiecesBuilt"; count: number; left: number }
  | { type: "housePiecesTaken"; count: number; returned: { id: ItemId; quantity: number }[] }
  | { type: "boatSupplied"; itemId: ItemId; quantity: number }
  | { type: "raftPlanned" }
  | { type: "raftsJoined"; deck: number }
  /** `floats`: od teraz da się nią pływać. */
  | { type: "raftPiecesBuilt"; count: number; left: number; floats: boolean; canoe?: true }
  | { type: "canoeWobbles" }
  | { type: "capsized" }
  | { type: "raftPiecesTaken"; count: number; returned: { id: ItemId; quantity: number }[] }
  | { type: "boatRepaired"; hull: number }
  | { type: "boatHit"; amount: number; hull: number }
  | { type: "boatSunk" }
  | { type: "treeTapped" | "girderFreed" | "unhitched" }
  /** Znaleziona skrzynia zostaje na miejscu jako pojemnik. `left` mówi, czy coś jeszcze w niej jest. */
  | { type: "boxOpened"; kind: StoreKind }
  | { type: "hitched"; tow: number }
  | { type: "embarked" }
  | { type: "landed"; zone: number; newIsland: boolean }
  | { type: "dived"; wreck: number }
  | { type: "surfaced" }
  | { type: "tankOpened"; seconds: number; left: number }
  | { type: "tanksFilled"; count: number; seconds: number; by: "power" | "fuel" }
  | { type: "airLow"; seconds: number }
  | { type: "ailing" | "cured"; kind: Ailment }
  | { type: "damaged"; cause: DamageCause; amount: number }
  /** Cios gracza. `left` to ile zdrowia zostało stworzeniu, w procentach. */
  | { type: "creatureHit"; kind: CreatureId; left: number }
  | { type: "creatureSlain"; kind: CreatureId }
  | { type: "attacked"; animal: AnimalId; amount: number }
  /** Z ciemności wychodzi prawdziwe zwierzę. Nie rani samo: gracz może walczyć, odskoczyć albo uciec. */
  | { type: "stalked"; animal: AnimalId }
  /** Zwierzę podeszło, ale obóz je zatrzymał. */
  | { type: "attackAvoided"; animal: AnimalId }
  /** Wskaźnik właśnie spadł do zera. */
  | { type: "exhausted"; stat: "hunger" | "thirst" | "stamina" }
  | { type: "dayStarted"; day: number; weather: WeatherId; thirst: number }
  | { type: "nightFell" }
  /** Ziemia drży, a za tyle minut wybuchnie wulkan. */
  | { type: "tremor"; minutes: number }
  | { type: "eruptionStarted" | "eruptionOver" }
  /** Kamień z wulkanu zerwał kawałek dachu. */
  | { type: "houseStruck"; count: number; at: { x: number; z: number }; level: 0 | 1 | 2 | 3 }
  /** Koniec gry: rejs do domu albo ratunek wezwany przez radio. */
  | { type: "gameWon"; by: "raft" | "radio" }
  | { type: "gameLost"; cause: DamageCause };

export interface TurnResult {
  state: GameState;
  events: GameEvent[];
}

export const isNight = (state: GameState) => state.minute >= CLOCK.dusk || state.minute < CLOCK.dawn;

/** Czy gracz stoi blisko danego miejsca. */
export function isNear({ site, sailing, position }: GameState, place: Place | null): boolean {
  return place !== null && site === null && sailing === null && position !== null && Math.hypot(place.x - position.x, place.z - position.z) <= CAMP_RANGE;
}

export function hasNearby(state: GameState, id: BuildingId): boolean {
  return state.buildings.some((building) => building.id === id && !building.cold && isNear(state, building));
}

/** Czy gracz stoi w swoim domu: `closed` to zamknięty pokój z dachem, `roofed` to sam dach nad głową. */
export function houseCover({ site, sailing, position, houses }: GameState): Cover | null {
  if (site !== null || sailing !== null || !position) return null;
  const covers = houses.map((house) => coverAt(house, position.level ?? 0, cellUnder(house.place, position), houses));
  return covers.find((cover) => cover === "closed") ?? covers.find((cover) => cover === "frail") ?? covers.find((cover) => cover) ?? null;
}
/** Co zastępuje prostsze stanowisko: ognisko obkłada się kamieniami i stawia nad nim ruszt, trójnóg ma własne ognisko, a w kuchni jest i ogień, i garnek. */
const better: Partial<Record<BuildingId, readonly BuildingId[]>> = { campfire: ["fireRing", "spit", "tripod", "kitchen"], fireRing: ["spit", "tripod", "kitchen"], spit: ["tripod", "kitchen"], tripod: ["kitchen"] };
/** Czy wśród tych budowli jest to stanowisko albo lepsze. */
export const standsIn = (list: readonly { id: BuildingId; cold?: true }[], id: BuildingId): boolean => list.some((one) => !one.cold && (one.id === id || (better[id]?.includes(one.id) ?? false)));
/** Czy gracz stoi przy tym stanowisku albo przy lepszym. */
export const atStation = (state: GameState, id: BuildingId): boolean => hasNearby(state, id) || (better[id] ?? []).some((one) => hasNearby(state, one));
/** Budowle z otwartym ogniem: można przy nich gotować, a stworzenia je omijają. */
export const isHearth = (id: BuildingId): boolean => id === "campfire" || (better.campfire?.includes(id) ?? false);
/** Ognisko, trójnóg albo kuchnia, w których naprawdę się pali. */
export const burns = ({ id, cold }: { id: BuildingId; cold?: true }): boolean => isHearth(id) && !cold;
/** Piece: ogień jest w środku, więc zwierząt nie odstrasza i nie piecze się nad nim, ale bez niego nic się nie wypali. */
export const isFurnace = (id: BuildingId): boolean => id === "kiln" || id === "oven" || id === "forge" || id === "refinery";
/** Wszystko, co pali drewno. */
export const takesWood = (id: BuildingId): boolean => isHearth(id) || isFurnace(id);
/** Ognisko albo piec, w którym teraz się pali. */
export const isHot = ({ id, cold }: { id: BuildingId; cold?: true }): boolean => takesWood(id) && !cold;
/** Młotek w ręce: tylko z nim coś się składa albo rozbiera. */
/** Rozbiera tylko łom trzymany w ręce. */
export const holdsCrowbar = ({ hand }: Pick<GameState, "hand">): boolean => hand === "crowbar";
export const holdsHammer = ({ hand }: Pick<GameState, "hand">): boolean => hand === "hammer";
/** Jednorazowe zastępstwa: ostrze z muszli za nóż i zestaw do szycia za igłę. */
export const makeshift: Partial<Record<ItemId, ItemId>> = { knife: "shellBlade", needle: "sewingKit" };
/** Czy jest czym pracować. Garnek może też stać na ogniu obok. */
export const hasTool = (state: GameState, id: ItemId): boolean => countOwned(state, id) > 0 || (id === "pot" && state.buildings.some((one) => one.pot && isNear(state, one))) || (makeshift[id] !== undefined && countOwned(state, makeshift[id]) > 0);
/** Co gracz naprawdę ma na miejscu tego narzędzia: ostrze z muszli udaje nóż, a zestaw do szycia igłę. */
export const standIn = (state: GameState, id: ItemId): ItemId => { const other = makeshift[id]; return other && countOwned(state, id) === 0 && countOwned(state, other) > 0 ? other : id; };
/** Czy gracz jest w zamkniętym, murowanym pokoju. */
export function inBrickHouse(state: GameState): boolean {
  const { position, houses } = state;
  return position !== null && houseCover(state) === "closed" && houses.some((house) => madeOf(house, `floor${position.level ?? 0}:${cellUnder(house.place, position)}`) === "brick");
}
/** Czy gracz stoi przy łóżku, na tym samym piętrze. */
export const byBunk = (state: GameState): boolean => state.stores.some((one) => one.kind === "bunk" && (one.level ?? 0) === (state.position?.level ?? 0) && isNear(state, one) && Math.hypot(one.x - state.position!.x, one.z - state.position!.z) < BUNK.reach);
/** Kajuta tratwy, którą płynie gracz, albo stojącej obok na brzegu. */
export const cabinNearby = (state: GameState) => state.boats.some((boat, index) => (state.sailing !== null ? index === state.sailing : !state.dive && isNear(state, boat)) && hasCabin(boat));
/** Schronienie albo kajuta w pobliżu, albo dach własnego domu nad głową. */
export const isSheltered = (state: GameState) => hasNearby(state, "shelter") || cabinNearby(state) || houseCover(state) !== null;

// Pomocnicze funkcje poniżej zmieniają roboczą kopię z takeTurn, nigdy stan podany z zewnątrz.

/** Prawda z podaną szansą w procentach. */
export function chance({ state }: TurnResult, percent: number): boolean {
  const roll = nextRandom(state.rng);
  state.rng = roll.state;
  return roll.value * 100 < percent;
}

/** Liczba całkowita z przedziału, razem z końcami. */
export function randomInt({ state }: TurnResult, min: number, max: number): number {
  const roll = nextRandom(state.rng);
  state.rng = roll.state;
  return min + Math.floor(roll.value * (max - min + 1));
}

/** Zmienia wskaźnik w granicach 0-100 i zwraca faktyczną zmianę. */
export function changeStat({ state }: TurnResult, stat: "health" | "hunger" | "thirst" | "stamina", delta: number): number {
  const before = state[stat];
  state[stat] = Math.min(MAX_STAT, Math.max(0, before + delta));
  return state[stat] - before;
}

/** Od tylu punktów zużycia gra ostrzega. */
const WORN = 80;
/** Na to pancerz nie pomaga. */
const PIERCING: ReadonlySet<DamageCause> = new Set(["sea", "drowning", "worn", "storm", "hunger", "thirst"]);
/** Kąsa po nogach, więc pomagają na to buty. */
const LOW: ReadonlySet<DamageCause> = new Set(["snake", "viper", "spider"]);
/** Ile z tej rany zostanie po uderzeniu w pancerz. */
export const softened = (state: GameState, amount: number, cause: DamageCause) => (amount <= 0 || PIERCING.has(cause) || !state.worn ? amount : Math.max(1, Math.round(amount * (1 - protection(state) / 100) * (LOW.has(cause) ? biteLeft(state) : 1))));

/** Rana. Pancerz ją zmniejsza i sam się przy tym zużywa. */
export function damage(turn: TurnResult, strength: number, cause: DamageCause): void {
  if (strength <= 0 || turn.state.status !== "playing") return;
  const amount = softened(turn.state, strength, cause), { worn } = turn.state;
  if (worn && !PIERCING.has(cause)) for (const slot of armourSlots) {
    const one = worn[slot];
    const guard = one && items[one.id].guard;
    if (!one || !guard) continue;
    const before = one.wear ?? 0;
    one.wear = before + guard.wear;
    if (one.wear >= 100) {
      delete worn[slot];
      turn.events.push({ type: "toolBroke", itemId: one.id });
    } else if (before < WORN && one.wear >= WORN) turn.events.push({ type: "toolWorn", itemId: one.id });
  }
  if (worn && Object.keys(worn).length === 0) delete turn.state.worn;
  turn.events.push({ type: "damaged", cause, amount: -changeStat(turn, "health", -amount) });
  if (turn.state.health === 0) {
    turn.state.status = "lost";
    return void turn.events.push({ type: "gameLost", cause });
  }
  const ailment = ailmentOf(cause, amount);
  if (ailment) fallIll(turn, ailment);
}

/** Powolna utrata zdrowia z głodu albo pragnienia, bez osobnego zdarzenia co minutę. */
export function drain(turn: TurnResult, amount: number, cause: DamageCause): void {
  if (amount <= 0 || turn.state.status !== "playing") return;
  changeStat(turn, "health", -amount);
  if (turn.state.health > 0) return;
  turn.state.status = "lost";
  turn.events.push({ type: "gameLost", cause });
}

/** Jaka część rany zostaje, gdy gracz trzyma tę rzecz w ręce. */
export const armor = (id: ItemId) => { const { hold } = items[id]; return typeof hold === "number" ? hold : 1; };

// Rzeczy: ile ich jest, ile miejsca zajmują i gdzie się jeszcze zmieszczą.

export const countIn = (list: readonly InventorySlot[], id: ItemId) => list.reduce((sum, slot) => (slot.id === id ? sum + slot.quantity : sum), 0);
/** Ile sztuk gracz ma przy sobie. */
export const countItem = (state: GameState, id: ItemId) => countIn(state.inventory, id);
/** Czy latarka ma jeszcze prąd albo zapasową baterię. */
export const canPower = (state: GameState) => state.charge > 0 || countItem(state, "battery") > 0;
/** Latarka na głowie ma prąd. Świeci sama, gdy jest ciemno. */
export const lampOn = (state: GameState) => state.worn?.head?.id === "headlamp" && state.charge > 0;
/** Czy gracz ma w ręce albo na głowie coś, co świeci. */
export const hasLight = (state: GameState) => lampOn(state) || (state.offhand === "flashlight" && state.charge > 0) || (state.offhand === "torch" && state.light > 0);
/** Czy gracz ma tę rzecz i może ją trzymać. Zapalonej pochodni nie ma już w ekwipunku. */
/** Czy tę rzecz w ogóle da się trzymać w jednej dłoni. Pień niesie się w obu, plecak nosi na plecach, a woda jest w naczyniu. */
export const holdable = (id: ItemId) => !items[id].heavy && (items[id].carry === undefined || items[id].handy === true) && !waters.includes(id);
export const canGrip = (state: GameState, id: ItemId) => holdable(id) && (countItem(state, id) > 0 || (id === "torch" && state.light > 0));
/** Ile sztuk mieści się na jednym miejscu. Narzędzia leżą na liście osobno, bo każde ma swój stan, ale miejsce zajmują wspólne. Plecaki i ciężary zawsze liczą się pojedynczo. */
export const pileSize = (id: ItemId) => (items[id].heavy || items[id].carry ? items[id].stack : Math.max(TRIAL.stack, items[id].stack));
/** Ile miejsc zajmują rzeczy. Duży stos zajmuje kilka. */
export const slotsUsed = (list: readonly InventorySlot[]) => {
  // Woda stoi w naczyniach, więc sama nie zajmuje miejsca. Zajmuje je tylko ta, na którą naczyń nie starcza (stary zapis).
  const spare = looseWater(list);
  return [...new Set(list.map(({ id }) => id))].reduce((sum, id) => sum + Math.ceil((waters.includes(id) ? spare[id as Water] ?? 0 : countCommon(list, id)) / pileSize(id)), 0) + list.reduce((sum, { id, quantity, apart }) => sum + (apart === undefined ? 0 : Math.ceil(quantity / pileSize(id))), 0);
};
/** Ile sztuk leży we wspólnym stosie, bez tych, które gracz trzyma w osobnych okienkach. */
export const countCommon = (list: readonly InventorySlot[], id: ItemId) => list.reduce((sum, slot) => (slot.id === id && slot.apart === undefined ? sum + slot.quantity : sum), 0);
/** Osobne okienko o tym numerze. Bez numeru chodzi o wspólny stos. */
export const apartIn = <T extends InventorySlot>(list: readonly T[], id: ItemId, apart?: number): T | undefined => (apart === undefined ? undefined : list.find((slot) => slot.id === id && slot.apart === apart));
export const nextApart = (list: readonly InventorySlot[]) => list.reduce((most, { apart = 0 }) => Math.max(most, apart), 0) + 1;
/** Kolejność, w jakiej ubywa sztuk: najpierw wspólny stos, a osobne okienka na końcu. */
export const inOrder = (list: readonly InventorySlot[], id: ItemId) => { const all = list.filter((slot) => slot.id === id); return [...all.filter(({ apart }) => apart === undefined), ...all.filter(({ apart }) => apart !== undefined)]; };
/** Sztuka, której się używa: ta z ręki, a bez wskazanej najbardziej zniszczona ze wspólnego stosu. */
export function pieceOf(list: readonly InventorySlot[], id: ItemId, inHand: boolean): InventorySlot | undefined {
  const found = inOrder(list, id), free = found.filter(({ back }) => !back), all = inHand && free.length ? free : found, common = all.filter(({ apart }) => apart === undefined);
  return (inHand ? all.find(({ held }) => held) : undefined) ?? (items[id].stack > 1 ? all[0] : (common.length ? common : all).reduce<InventorySlot | undefined>((worst, slot) => (!worst || (slot.wear ?? 0) > (worst.wear ?? 0) ? slot : worst), undefined));
}
/** Ile czego jest w naczyniach albo poza nimi. */
export type Water = "water" | "dirtyWater";
export type Filling = Partial<Record<Water, number>>;
export const portions = (inside: Filling) => (inside.water ?? 0) + (inside.dirtyWater ?? 0);
/** Jeden rodzaj naczyń z listy: ile sztuk ma w sobie wodę pitną, ile brudną, ile jest pustych i ile porcji w nich stoi. */
export interface Vessel { id: ItemId; wet: number; foul: number; empty: number; inside: { water: number; dirtyWater: number } }
/**
 * Rozlewa wodę z listy po naczyniach, od pierwszego. Brudna i pitna nigdy nie stoją w jednym: brudna trzyma się naczyń,
 * w których już była (`foul`), a pitna pozostałych.
 */
function pour(list: readonly InventorySlot[]): { vessels: Vessel[]; loose: Record<Water, number> } {
  const loose = { water: countIn(list, "water"), dirtyWater: countIn(list, "dirtyWater") };
  const all = [...new Set(list.map(({ id }) => id).filter((id) => vessels[id]))].map((id) => {
    const count = countIn(list, id), marked = loose.dirtyWater > 0 ? list.reduce((sum, slot) => (slot.id === id ? sum + Math.min(slot.quantity, slot.foul ?? 0) : sum), 0) : 0;
    return { id, wet: 0, foul: 0, empty: count, marked, inside: { water: 0, dirtyWater: 0 } };
  });
  const fill = (kind: Water, most: (one: (typeof all)[number]) => number) => {
    for (const one of all) {
      const size = vessels[one.id]!, free = Math.min(one.empty, most(one)), part = Math.min(loose[kind], free * size), used = Math.ceil(part / size);
      if (part <= 0) continue;
      loose[kind] -= part;
      one.inside[kind] += part;
      one.empty -= used;
      if (kind === "water") one.wet += used; else one.foul += used;
    }
  };
  fill("dirtyWater", ({ marked }) => marked);
  fill("water", ({ empty, foul, marked }) => empty + foul - marked);
  fill("dirtyWater", ({ empty }) => empty);
  fill("water", ({ empty }) => empty);
  return { vessels: all.map(({ marked: _marked, ...one }) => one), loose };
}
export const fillings = (list: readonly InventorySlot[]): Vessel[] => pour(list).vessels;
/** Woda, na którą nie ma naczynia. */
export const looseWater = (list: readonly InventorySlot[]): Filling => pour(list).loose;
/** Woda w tylu pełnych naczyniach tego rodzaju: najpierw pitna, potem brudna, a z `dirty` tylko brudna. */
export function waterIn(list: readonly InventorySlot[], id: ItemId, count: number, dirty = false): Filling {
  const one = fillings(list).find((vessel) => vessel.id === id), size = vessels[id] ?? 0;
  if (!one) return {};
  const clean = dirty ? 0 : Math.min(count, one.wet), water = Math.min(clean * size, one.inside.water), dirtyWater = Math.min((count - clean) * size, one.inside.dirtyWater);
  return { ...(water > 0 && { water }), ...(dirtyWater > 0 && { dirtyWater }) };
}
/** Zapisuje przy lepszych narzędziach, z czego są, i daje każdemu osobne okienko. */
export function sortMakes(list: InventorySlot[]): void {
  for (const slot of list) {
    const make = slot.make ?? makeOf(slot.id, slot.wear);
    if (!make) continue;
    slot.make = make;
    slot.apart ??= nextApart(list);
  }
}
/** Zapisuje przy naczyniach, w których z nich stoi brudna woda. */
export function brand(list: InventorySlot[]): void {
  if (!list.some(({ id, foul }) => id === "dirtyWater" || foul !== undefined)) return;
  const marks = new Map(fillings(list).map(({ id, foul }) => [id, foul]));
  // Zostaje w tym samym naczyniu, a dopiero potem przechodzi na inne.
  for (const slot of [...list].sort((a, b) => (b.foul ?? 0) - (a.foul ?? 0))) {
    const part = Math.min(slot.quantity, marks.get(slot.id) ?? 0);
    delete slot.foul;
    if (part <= 0) continue;
    slot.foul = part;
    marks.set(slot.id, marks.get(slot.id)! - part);
  }
}
/** Ile jeszcze sztuk zmieści się na liście, która ma podaną liczbę miejsc. */
export function roomIn(list: readonly InventorySlot[], slots: number, id: ItemId): number {
  const stack = pileSize(id), had = countCommon(list, id);
  return Math.max(0, slots - slotsUsed(list)) * stack + Math.ceil(had / stack) * stack - had;
}
/** Największy plecak na liście. Reszta to zwykły bagaż. */
const packIn = (list: readonly InventorySlot[]) => list.reduce<ItemId | null>((best, { id }) => ((items[id].carry ?? 0) > (best ? items[best].carry! : 0) ? id : best), null);
/** Worek w lewej ręce. */
export const handBag = (state: Pick<GameState, "offhand">): ItemId | null => (state.offhand && items[state.offhand].carry ? state.offhand : null);
/** Plecak na plecach. Z butlami na plecach nie ma na niego miejsca, a worek z ręki się nie liczy. */
export function wornPack(state: GameState, list: readonly InventorySlot[] = state.inventory): ItemId | null {
  if (tanksOn(state).length) return null;
  const bag = handBag(state), at = bag ? list.findIndex(({ id }) => id === bag) : -1;
  return packIn(at < 0 ? list : list.filter((_, i) => i !== at));
}
/** Duże narzędzie albo broń, które wisi na plecach. */
export const slungOf = (state: GameState): InventorySlot | null => state.inventory.find(({ back }) => back) ?? null;
/** Rzeczy w plecaku bez tych, które gracz trzyma w rękach i ma przewieszone przez plecy. Paląca się pochodnia i tak nie jest już na liście. */
export function packed(state: GameState, list: readonly InventorySlot[] = state.inventory): InventorySlot[] {
  const left = list.map((slot) => ({ ...slot }));
  for (const id of [state.hand, state.offhand === "torch" && state.light > 0 ? null : state.offhand]) {
    if (!id) continue;
    // Naczynie w ręce trzyma swoją wodę.
    const along = vessels[id] ? waterIn(left, id, 1) : {};
    takeFrom(left, id, 1, pieceOf(left, id, true));
    pourAlong(left, along, () => true);
  }
  const slung = left.findIndex(({ back }) => back);
  if (slung >= 0) left.splice(slung, 1);
  return left;
}
/** Miejsca w samych kieszeniach spodni, a z butlami na plecach tylko przy pasie. */
const pocketRoom = (state: GameState) => (tanksOn(state).length ? SLOTS.belt : SLOTS.pockets);
/** Miejsca poza plecakiem i kieszeniami spodni: w kurtce, w worku trzymanym w lewej ręce, przy pasie i w pochwie na nóż. */
export const binSlots = (state: GameState): Record<Bin, number> => { const bag = handBag(state), belt = state.worn?.waist && items[state.worn.waist.id].belt; return { body: pocketsOf(state), hand: bag ? items[bag].carry! : 0, belt: belt?.small ?? 0, sheath: belt?.knife ? 1 : 0 }; };
/** Przy pasie mieszczą się tylko małe rzeczy, a w pochwie tylko nóż. */
export const accepts = (bin: Bin, id: ItemId) => (bin === "belt" ? isSmall(id) : bin === "sheath" ? id === "knife" : true);
/** Miejsca na cokolwiek: plecak, kieszenie, kurtka i worek w ręce. */
export const openSlots = (state: GameState, pack = wornPack(state)) => { const { body, hand } = binSlots(state); return pocketRoom(state) + body + hand + (pack ? items[pack].carry! : 0); };
/** Miejsca przy sobie i te już zajęte. Noszony plecak sam nie zajmuje miejsca. Pas dodaje tyle miejsc, ile małych rzeczy naprawdę może na nim wisieć, a dla rzeczy `next`, która do niego pasuje, wszystkie. */
const room = (all: readonly InventorySlot[], state: GameState, next?: ItemId) => {
  const list = packed(state, all), pack = wornPack(state, all), own = binSlots(state);
  const hung = (["belt", "sheath"] as const).reduce((sum, bin) => sum + (next && accepts(bin, next) ? own[bin] : own[bin] ? Math.min(own[bin], slotsUsed(list.filter(({ id }) => accepts(bin, id)))) : 0), 0);
  return { slots: openSlots(state, pack) + hung, used: slotsUsed(list) - (pack ? 1 : 0) };
};
export const bagSlots = (state: GameState) => room(state.inventory, state).slots;
export const bagUsed = (state: GameState) => room(state.inventory, state).used;
export function bagRoom(state: GameState, id: ItemId): number {
  const { slots, used } = room(state.inventory, state, id), { heavy, carry = 0 } = items[id], pack = wornPack(state);
  if (heavy) return 0;
  // Woda wlewa się do naczyń, które gracz już ma, więc pełny plecak w niczym nie przeszkadza.
  if (waters.includes(id)) return Math.max(waterRoom(state, id as Water), roomIn(packed(state), slots + (pack ? 1 : 0), id));
  // Większy plecak idzie od razu na plecy, a dotychczasowy trafia do niego.
  if (!tanksOn(state).length && carry > (pack ? items[pack].carry! : 0)) return used + (pack ? 1 : 0) <= slots - (pack ? items[pack].carry! : 0) + carry ? 1 : 0;
  return roomIn(packed(state), slots + (pack ? 1 : 0), id);
}
/** Czy można oddać tę rzecz: noszonego plecaka nie da się zdjąć, dopóki reszta nie zmieści się bez niego. */
export function keepsBackpack(state: GameState, id: ItemId): boolean {
  const { inventory } = state;
  if (!items[id].carry || (id !== wornPack(state) && id !== state.offhand)) return true;
  // Drugi taki sam zostaje na plecach, więc oddać można ten z bagażu.
  if (countIn(inventory, id) > 1) return true;
  const index = inventory.findIndex((one) => one.id === id), { slots, used } = room(inventory.filter((_, i) => i !== index), { ...state, offhand: state.offhand === id ? null : state.offhand });
  return used <= slots;
}

/** Dokłada rzeczy do listy bez sprawdzania miejsca. Narzędzia leżą osobno. */
export function put(list: InventorySlot[], id: ItemId, quantity: number, old = 0): void {
  const slot = items[id].stack > 1 && list.find((one) => one.id === id && one.apart === undefined);
  if (slot) { slot.quantity += quantity; if (old) slot.old = (slot.old ?? 0) + old; }
  else if (items[id].stack > 1) list.push({ id, quantity, ...(old > 0 && { old }) });
  else for (let i = 0; i < quantity; i++) list.push({ id, quantity: 1 });
}
/** Ile z podanej liczby sztuk będzie wczorajszych. Najpierw zawsze schodzą starsze. */
export const oldAmong = (list: readonly InventorySlot[], id: ItemId, quantity: number) => Math.min(quantity, list.reduce((sum, slot) => sum + (slot.id === id ? slot.old ?? 0 : 0), 0));
/** Zabiera z listy najwyżej tyle sztuk i zwraca, ile zabrano. Ze wskazanego miejsca (`only`) albo ze wszystkich, a osobne okienka na końcu. */
export function takeFrom(list: InventorySlot[], id: ItemId, quantity: number, only?: InventorySlot): number {
  let left = quantity;
  for (const slot of only ? [only] : inOrder(list, id)) {
    if (left <= 0) break;
    const taken = Math.min(left, slot.quantity);
    slot.quantity -= taken;
    if (slot.old !== undefined && (slot.old -= taken) <= 0) delete slot.old;
    left -= taken;
    if (slot.quantity === 0) list.splice(list.indexOf(slot), 1);
  }
  return quantity - left;
}

/** Pojemnik na ziemi albo wszystkie skrzynie jednej tratwy. */
export interface ContainerRef { kind: "store" | "raft"; index: number }
export interface Container { ref: ContainerRef; name: string; icon: string; slots: number; /** Beczka: co i ile się w niej mieści. */ holds?: Partial<Record<ItemId, number>>; /** Ta sama lista co w stanie gry. */ items: InventorySlot[] }
/** Ile sztuk zmieści się w pojemniku. Beczka przyjmuje tylko płyny, a nowego nie doleje do innego. */
export function roomInBox({ items: list, slots, holds }: Pick<Container, "items" | "slots" | "holds">, id: ItemId): number {
  if (items[id].heavy) return 0;
  // Woda w skrzyni stoi tylko w naczyniach, które też tam leżą.
  if (!holds) return waters.includes(id) ? Math.max(0, Math.min(roomIn(list, slots, id), vesselRoom(list, id as Water))) : roomIn(list, slots, id);
  return list.some((one) => one.id !== id && !(waters.includes(one.id) && waters.includes(id))) ? 0 : (holds[id] ?? 0) - list.reduce((sum, one) => sum + one.quantity, 0);
}
/** Brudna woda psuje całą pitną w beczce. */
export function taint({ items: list, holds }: Pick<Container, "items" | "holds">): void {
  const clean = countIn(list, "water");
  if (holds && clean > 0 && countIn(list, "dirtyWater") > 0) put(list, "dirtyWater", takeFrom(list, "water", clean));
}
/** Jak pełny jest pojemnik: zajęte i wszystkie miejsca, a w beczce porcje. */
export function fullness({ items: list, slots, holds }: Pick<Container, "items" | "slots" | "holds">): [number, number] {
  const inside = list[0];
  return holds ? [inside?.quantity ?? 0, inside ? holds[inside.id] ?? 0 : Math.max(...Object.values(holds))] : [slotsUsed(list), slots];
}
/** Ile wody zmieści się jeszcze w naczyniach z listy. Ujemne, gdy wody jest za dużo. */
export const vesselRoom = (list: readonly InventorySlot[], kind: Water = "water") => fillings(list).reduce((sum, { id, wet, foul, empty }) => sum + (empty + (kind === "water" ? wet : foul)) * vessels[id]!, 0) - countIn(list, kind);
/** Które naczynia bierze gracz: puste, z wodą pitną (`true`) albo z brudną. */
export type Wet = boolean | "dirty";
/**
 * Woda, która idzie razem z tyloma zabranymi naczyniami. `wet` to naczynia z wodą, a bez niego gracz bierze puste,
 * więc idzie tylko to, co nie zmieści się w pozostałych. Licz to, zanim naczynie zniknie z listy.
 */
export function waterAlong(list: readonly InventorySlot[], id: ItemId, count: number, wet: Wet): Filling {
  if (!vessels[id]) return {};
  if (wet) return waterIn(list, id, count, wet === "dirty");
  if (countIn(list, "dirtyWater") > 0) return waterIn(list, id, count - (fillings(list).find((one) => one.id === id)?.empty ?? 0));
  const over = Math.min(0, vesselRoom(list)) - vesselRoom(list) + count * vessels[id]!;
  const water = Math.max(0, Math.min(over, countIn(list, "water")));
  return water > 0 ? { water } : {};
}
/** Zabiera z listy wodę, która poszła z naczyniem, i oddaje ją dalej. Zwraca false, gdy nie ma dla niej miejsca. */
export function pourAlong(list: InventorySlot[], along: Filling, onto: (id: ItemId, quantity: number) => boolean): boolean {
  return (["water", "dirtyWater"] as const).every((kind) => { const part = takeFrom(list, kind, along[kind] ?? 0); return part <= 0 || onto(kind, part); });
}
/** Ile jeszcze porcji wody zmieści się w naczyniach, które gracz ma przy sobie. */
export const waterRoom = (state: GameState, kind: Water = "water") => Math.max(0, vesselRoom(state.inventory, kind));
/** Czy po gotowaniu wody jest więcej, niż mieszczą naczynia. Co gracz już niósł w starym zapisie, to mu zostaje. */
export const spills = (before: GameState, after: GameState) => countItem(after, "water") - countItem(before, "water") > waterRoom(before);

/** Pojemniki w zasięgu gracza, od najbliższego. Na morzu tylko te na jego tratwie. */
export function containersNearby(state: GameState): Container[] {
  const { position } = state, away = (place: Place) => (position ? Math.hypot(place.x - position.x, place.z - position.z) : 0);
  const found = [
    ...state.stores.flatMap((store, index) => (store.kind !== "girder" && isNear(state, store) ? [{ away: away(store), ref: { kind: "store" as const, index }, name: stores[store.kind].name, icon: stores[store.kind].icon, slots: stores[store.kind].slots, ...(stores[store.kind].holds && { holds: stores[store.kind].holds }), items: store.items }] : [])),
    ...state.boats.flatMap((boat, index) => (cargoSlots(boat) > 0 && (state.sailing !== null ? index === state.sailing : !state.dive && isNear(state, boat)) ? [{ away: away(boat), ref: { kind: "raft" as const, index }, name: "Skrzynia na tratwie", icon: "🛶", slots: cargoSlots(boat), items: boat.cargo }] : [])),
  ];
  return found.sort((a, b) => a.away - b.away).map(({ away: _, ...one }) => one);
}
/** Segmenty masztu leżące obok gracza, jako numery w `stores`. */
export const girdersNearby = (state: GameState): number[] => state.stores.flatMap((one, index) => (one.kind === "girder" && isNear(state, one) ? [index] : []));
/** Ciężkie rzeczy leżące na ziemi w zasięgu rąk, od najbliższej, jako numery w `dropped`. */
export function heavyNearby({ position, dropped, site }: GameState, id: ItemId): number[] {
  if (!items[id].heavy || !position) return [];
  const away = (i: number) => Math.hypot(dropped[i]!.x - position.x, dropped[i]!.z - position.z);
  return dropped.flatMap((one, i) => (one.itemId === id && one.site === site && away(i) < HANDS.reach ? [i] : [])).sort((a, b) => away(a) - away(b));
}
/** Ile sztuk gracz może zużyć: przy sobie, w pojemnikach obok, a ciężkie w rękach i na ziemi. */
export const countOwned = (state: GameState, id: ItemId) => (items[id].heavy ? heavyNearby(state, id).length + (state.carrying === id ? 1 : 0) : 0) + containersNearby(state).reduce((sum, box) => sum + countIn(box.items, id), countItem(state, id));

/** Dodaje przedmiot. Zwraca false i nic nie zmienia, gdy całość się nie zmieści. */
export function addItem({ state }: TurnResult, id: ItemId, quantity: number): boolean {
  if (bagRoom(state, id) < quantity) return false;
  put(state.inventory, id, quantity);
  return true;
}
/** Oddaje rzeczy graczowi, a czego nie uniesie, to do pojemników obok. Zwraca, ile się zmieściło. */
export function stow({ state }: TurnResult, id: ItemId, quantity: number): number {
  let left = quantity;
  const fill = (list: InventorySlot[], room: number) => { const part = Math.min(left, room); if (part > 0) { put(list, id, part); left -= part; } };
  fill(state.inventory, bagRoom(state, id));
  for (const box of containersNearby(state)) fill(box.items, roomInBox(box, id));
  return quantity - left;
}

/** Zabiera przedmioty, które gracz ma przy sobie. Zwraca false i nic nie zmienia, gdy jest ich za mało. */
export function removeItem({ state }: TurnResult, id: ItemId, quantity: number, only?: InventorySlot): boolean {
  if ((only ? only.quantity : countItem(state, id)) < quantity) return false;
  takeFrom(state.inventory, id, quantity, only);
  return true;
}
/** Przekłada rzeczy z listy na listę. Narzędzia zachowują swoje zużycie, a jedzenie wiek. */
export function transfer(from: InventorySlot[], to: InventorySlot[], id: ItemId, quantity: number, only?: InventorySlot, keepApart = false): void {
  // Całe osobne okienko przechodzi jako osobne, jeśli jest na nie miejsce.
  if (only && keepApart && quantity >= only.quantity) { const { held: _held, back: _back, bin: _bin, ...slot } = only; from.splice(from.indexOf(only), 1); to.push({ ...slot, apart: nextApart(to) }); return; }
  if (items[id].stack > 1) { const old = oldAmong(only ? [only] : from, id, quantity); return put(to, id, takeFrom(from, id, quantity, only), old); }
  for (let left = quantity; left > 0; left--) {
    const slot = only ?? inOrder(from, id)[0], at = slot ? from.indexOf(slot) : -1;
    if (at < 0) return;
    const { apart: _apart, held: _held, back: _back, bin: _bin, ...moved } = from.splice(at, 1)[0]!;
    to.push(moved);
  }
}

/** Zużywa narzędzie tego rodzaju: to z ręki, a bez niego najbardziej zniszczone, najpierw przy graczu. Zwraca false, gdy żadnego nie ma w zasięgu. */
export function useTool(turn: TurnResult, id: ItemId, points: number): boolean {
  const { state, events } = turn;
  // Ostrze z muszli zastępuje nóż, a zestaw do szycia igłę tylko raz.
  const other = makeshift[id];
  if (other && countOwned(state, id) === 0 && spend(turn, other, 1)) return events.push({ type: "toolBroke", itemId: other }), true;
  const list = [state.inventory, ...containersNearby(state).map((box) => box.items)].find((one) => countIn(one, id) > 0);
  if (!list) return false;
  const slot = pieceOf(list, id, list === state.inventory && (state.hand === id || state.offhand === id))!, before = slot.wear ?? 0;
  if (points <= 0) return true;
  slot.wear = before + points;
  if (slot.wear >= 100) {
    list.splice(list.indexOf(slot), 1);
    events.push({ type: "toolBroke", itemId: id });
  } else if (before < WORN && slot.wear >= WORN) events.push({ type: "toolWorn", itemId: id });
  return true;
}

/** Zużywa materiały: najpierw te przy sobie, potem z pojemników obok. */
export function spend({ state }: TurnResult, id: ItemId, quantity: number): boolean {
  if (countOwned(state, id) < quantity) return false;
  if (items[id].heavy) {
    const inHands = state.carrying === id && quantity > 0 ? 1 : 0, used = new Set(heavyNearby(state, id).slice(0, quantity - inHands));
    if (inHands) state.carrying = null;
    state.dropped = state.dropped.filter((_, i) => !used.has(i));
    return true;
  }
  let left = quantity - takeFrom(state.inventory, id, quantity);
  for (const box of containersNearby(state)) left -= takeFrom(box.items, id, left);
  return true;
}
