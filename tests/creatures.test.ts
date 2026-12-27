import { floorAt } from "../src/world/underwater";
import { describe, expect, it } from "vitest";
import { shoot } from "../src/game/shooting";
import type { FieldItem } from "../src/world/fieldItems";
import type { Point } from "../src/world/hex";

import { gather, wait } from "../src/game/actions";
import { creatures, dwellers, nesting, FIGHT, lifeOf, SNEAK, type CreatureId } from "../src/game/data/creatures";
import { items } from "../src/game/data/items";
import { hulks } from "../src/game/data/hulks";
import { gatherNodes, type NodeKind } from "../src/game/data/nodes";
import { sites } from "../src/game/data/sites";
import { zoneAt, zones } from "../src/game/data/zones";
import { ignores } from "../src/game/hands";
import { dodge, hitCreature, hurtOf, isSlain, lungeOf, sufferBite, swingOf, vigor } from "../src/game/fight";
import { loadGame, saveGame } from "../src/game/save";
import type { GameState, Position } from "../src/game/state";
import { createHerd, wake, PACE, spawnInside, spawnLand, type Animal, type Spawn, type Surroundings } from "../src/world/creatures";
import { ENTRANCE } from "../src/world/field";
import { createInterior, furnish, TILE } from "../src/world/interior";
import { createWalker, isEmptied, isLoot, isNode, WALK_SPEED } from "../src/world/walker";
import { createSeaLife, HUNT, visitorsOf, type AtSea } from "../src/world/seaLife";
import { cargo, createUnderwater, createDiver, DIVE_RADIUS, whereIs } from "../src/world/underwater";
import { wrecks } from "../src/game/data/wrecks";
import { eventsOf, game, memoryStore, rejection, seeds } from "./helpers";
import { worldOf } from "./world";

const { land } = worldOf(7);
const kinds = (Object.keys(creatures) as CreatureId[]).filter((id) => !creatures[id].swims), hostile = kinds.filter((id) => creatures[id].threat);
const boar = { id: 3, kind: "wildBoar" as const, zone: 1 };
/** Bije tak długo, aż stworzenie padnie. Zwraca stan i liczbę ciosów. */
function slay(state: GameState, beast: { id: number; kind: CreatureId; zone?: number }) {
  for (let blows = 1; blows < 100; blows++) {
    const result = hitCreature(state, beast);
    expect(rejection(result)).toBeUndefined();
    if (eventsOf(result, "creatureSlain").length) return { result, blows };
    state = result.state;
  }
  throw new Error("Nie padło");
}

describe("walka", () => {
  it("włócznia bije najmocniej, a pięść najsłabiej", () => {
    const blows = (["spear", "axe", "knife", null] as const).map((hand) => slay(game({ hand, inventory: hand ? [{ id: hand, quantity: 1 }] : [] }), boar).blows);
    expect(blows).toEqual([...blows].sort((a, b) => a - b));
    expect(blows[0]).toBeLessThanOrEqual(3);
    expect(blows[3]).toBeGreaterThan(6);
  });
  it("cios nie zmienia zegara, męczy i zużywa broń", () => {
    const before = game({ hand: "axe", inventory: [{ id: "axe", quantity: 1 }] }), { state } = hitCreature(before, boar);
    expect(state.minute).toBe(before.minute);
    expect(state.stamina).toBeLessThan(100);
    expect(state.inventory[0]!.wear).toBe(1);
    expect(vigor(state, boar)).toBeLessThan(100);
  });
  it("delfina, manty i żółwia morskiego nie da się uderzyć, a pokonanego nie da się bić dalej", () => {
    for (const kind of kinds.filter((id) => !lifeOf(id) && !creatures[id].folk)) expect(rejection(hitCreature(game(), { id: 0, kind }))).toBe("alreadyGathered");
    const { result } = slay(game(), boar);
    expect(rejection(hitCreature(result.state, boar))).toBe("alreadyGathered");
    expect(eventsOf(result, "carcassLeft").map(({ itemId }) => itemId)).toEqual(["boarCarcass"]);
  });
  it("zwierzę, które nocą wyszło z ciemności, też ginie, choć nie należy do żadnego terenu", () => {
    const guest = { ...boar, id: 20_010 }, { result } = slay(game(), guest);
    expect([isSlain(result.state, guest), isSlain(result.state, boar)]).toEqual([true, false]);
  });
  it("rana goi się do rana, a pokonane stworzenie wraca dopiero po kilku dniach", () => {
    const wounded = hitCreature(game({ minute: 300 }), boar).state;
    expect(hurtOf(wounded, boar)).toBeGreaterThan(0);
    expect(hurtOf(wait(wounded, 120).state, boar)).toBe(0);
    let { state } = slay(game({ minute: 300 }), boar).result;
    for (let day = 0; day < creatures.wildBoar.threat!.returnDays; day++) {
      expect(isSlain({ ...state, site: null }, { ...boar, zone: 1 })).toBe(true);
      state = wait({ ...state, minute: 300, health: 100, hunger: 100, thirst: 100, stamina: 100, site: 0 }, 120).state;
    }
    expect(isSlain({ ...state, site: null }, { ...boar, zone: 1 })).toBe(false);
    expect(state.hunted).toEqual({});
  });
  it("w przeszukanych podziemiach i wrakach nic nowego się nie pojawia, poza jaskiniami", () => {
    const skeleton = { id: 0, kind: "skeleton" as const }, fort = sites.findIndex(({ kind }) => kind === "fort");
    let { state } = slay(game({ site: fort, light: 9999, offhand: "torch" }), skeleton).result;
    for (let day = 0; day < 40; day++) state = wait({ ...state, minute: 300, health: 100, hunger: 100, thirst: 100, stamina: 100 }, 120).state;
    expect(isSlain(state, skeleton)).toBe(true);
    const loot: NodeKind[] = [...hulks.flatMap((hulk) => hulk.loot), ...cargo.flatMap((one) => [one.treasure, ...one.loot]), ...sites.flatMap(({ tunnel }) => tunnel?.loot ?? [])];
    for (const kind of loot) expect(gatherNodes[kind].regrowDays, kind).toBeUndefined();
    sites.forEach((_, site) => { for (const o of furnish(createInterior(7, site))) if (isNode(o)) if (o.kind !== "mooncapRing") expect(gatherNodes[o.kind].regrowDays, o.kind).toBeUndefined(); });
  });
  it("miejsce jest puste dopiero, gdy znikną z niego wszystkie łupy", () => {
    const { items: things } = createUnderwater(7, 0), loot = things.filter(isLoot).map(({ id }) => id);
    expect(isEmptied(things)).toBe(false);
    expect(isEmptied(things, loot.slice(1))).toBe(false);
    expect(isEmptied(things, loot)).toBe(true);
  });
  it("we wnętrzu liczy się osobno, a numery nie mylą się z rzeczami", () => {
    const inside = game({ site: 0, light: 100, offhand: "torch" }), { state } = slay(inside, { id: 0, kind: "skeleton" }).result;
    expect(Object.keys(state.hunted)).not.toContain("0");
    expect(state.gathered).toEqual({});
    expect(rejection(gather(state, { id: 0, kind: "stone" }))).toBeUndefined();
  });
  it("mocny cios i cios z zaskoczenia biją mocniej, ale mocny bardziej męczy", () => {
    const hurt = (blow: Parameters<typeof hitCreature>[2], rng: number, hand: "spear" | null = null) => hurtOf(hitCreature(game({ rng, hand, inventory: hand ? [{ id: hand, quantity: 1 }] : [] }), { ...boar, kind: "crocodile" }, blow).state, boar);
    const mean = (blow: Parameters<typeof hitCreature>[2]) => seeds(60).reduce((sum, rng) => sum + hurt(blow, rng), 0) / 60;
    expect(mean({ heavy: true }) / mean({})).toBeCloseTo(FIGHT.heavy, 0.5);
    expect(mean({ ambush: true }) / mean({})).toBeCloseTo(FIGHT.ambush, 0);
    expect(hitCreature(game(), boar, { heavy: true }).state.stamina).toBe(100 - FIGHT.heavyStamina);
    expect(rejection(hitCreature(game({ stamina: 15 }), boar, { heavy: true }))).toBe("tooTired");
    expect(eventsOf(hitCreature(game(), boar, { ambush: true }), "ambushed")).toHaveLength(1);
    // Nóż jest najszybszy, a włócznia sięga najdalej.
    expect(swingOf("knife")).toBeLessThan(swingOf(null));
    expect(swingOf("axe")).toBeGreaterThan(swingOf("spear"));
    expect(lungeOf("spear")).toBeGreaterThan(lungeOf("knife"));
  });
  it("unik kosztuje staminę i nie działa na tratwie", () => {
    expect(dodge(game()).state.stamina).toBe(100 - FIGHT.dodge.stamina);
    // Bez sił też da się odskoczyć, tylko bliżej.
    expect([rejection(dodge(game({ stamina: 5 }))), dodge(game({ stamina: 5 })).state.stamina]).toEqual([undefined, 0]);
    expect(rejection(dodge(game({ sailing: 0 })))).toBe("atSea");
  });
  it("broń w ręce osłabia ranę, a każda rana mieści się w granicach", () => {
    for (const kind of hostile) for (const rng of seeds(20)) {
      const { minDamage, maxDamage } = creatures[kind].threat!, bare = 100 - sufferBite(game({ rng }), kind).state.health, armed = 100 - sufferBite(game({ rng, hand: "spear", inventory: [{ id: "spear", quantity: 1 }] }), kind).state.health;
      expect(bare).toBeGreaterThanOrEqual(minDamage);
      expect(bare).toBeLessThanOrEqual(maxDamage);
      expect(armed).toBeLessThan(bare);
      // Nikt nie zabija zdrowego gracza trzema ugryzieniami.
      expect(maxDamage * 3).toBeLessThan(100);
    }
    expect(eventsOf(sufferBite(game({ health: 1 }), "zombie"), "gameLost")[0]?.cause).toBe("zombie");
  });
  it("łupy istnieją, a zapis pamięta pokonanych", () => {
    for (const kind of hostile) for (const { id } of creatures[kind].threat!.loot) expect(items[id]).toBeDefined();
    const store = memoryStore(), { state } = slay(game(), boar).result;
    saveGame(store, state);
    expect(loadGame(store)?.hunted).toEqual(state.hunted);
  });
});

describe("gdzie żyją", () => {
  it("numery i miejsca są zawsze te same", () => expect(spawnLand(land, 1)).toEqual(spawnLand(land, 1)));
  it.each(zones.map(({ name }, zone) => [name, zone] as const))("%s: stoją na suchym, z dala od wejść i startu", (_, zone) => {
    const spawns = spawnLand(land, zone), threats = spawns.filter(({ kind }) => creatures[kind].threat);
    expect(spawns.length - threats.length).toBeGreaterThan(15);
    for (const o of spawns) expect(land.shapeAt(o.x, o.z)).toBeGreaterThan(0.2);
    for (const o of threats) for (const door of land.entrances) expect(Math.hypot(o.x - door.x, o.z - door.z)).toBeGreaterThan(ENTRANCE + 20);
    if (zone === 0) expect(threats).toEqual([]);
    else expect(threats.length).toBeGreaterThan(2);
    // Mięso to dodatek za ryzyko. Cały heks daje go mniej niż jedna czwarta dziennej potrzeby.
    const perDay = threats.reduce((sum, { kind }) => { const { loot, returnDays } = creatures[kind].threat!; return sum + ((loot.find(({ id }) => id === "meat")?.chance ?? 0) / 100) * items.roastMeat.restores!.hunger! / returnDays; }, 0);
    expect(perDay).toBeLessThan(71 / 4);
  });
  it("jaguary są tylko na dalszych wyspach", () => {
    const withJaguar = zones.map((_, zone) => zone).filter((zone) => spawnLand(land, zone).some(({ kind }) => kind === "jaguar"));
    expect(withJaguar.length).toBeGreaterThan(3);
    for (const zone of withJaguar) expect(zoneAt(zone).island).toBeGreaterThan(0);
  });
  it.each(sites.map(({ name }, site) => [name, site] as const))("%s: potwory są w głębi, każdy w innym miejscu", (_, site) => {
    const inside = createInterior(7, site), spawns = spawnInside(inside), { kind: place } = sites[site]!, allowed = [...dwellers[place], nesting[place]].map(({ kind }) => kind);
    expect(spawns.length).toBeGreaterThanOrEqual(site === 0 ? 4 : 5);
    for (const o of spawns) {
      expect(allowed).toContain(o.kind);
      expect(inside.wayOut(o)).toBeGreaterThanOrEqual(5.5 * TILE);
      expect(inside.isFlooded(o)).toBe(false);
    }
  });
});

describe("małpy na drzewach", () => {
  const start = land.fields[1]!.start;
  const tree = (id: number, x: number, z: number): FieldItem => ({ id, kind: "tree", x: start.x + x, z: start.z + z, y: land.heightAt(start.x + x, start.z + z), turn: id, scale: 1.2, radius: 0.5 }) as FieldItem;
  const grove = [tree(1, 20, 0), tree(2, 26, 2), tree(3, 24, 7), tree(4, 30, 6), tree(5, 18, 7)];
  const watch = (seconds: number, player: Point) => {
    const walker = createWalker(land, grove), herd = createHerd(walker, () => true, 3, [{ id: 0, kind: "monkey", x: start.x + 21, z: start.z + 1, zone: 1 }]);
    const around = { player, prey: true, caution: 1, isSafe: () => false } as unknown as Parameters<typeof herd.update>[1], acts = new Map<string, number>();
    let high = 0, jerk = 0, count = 0, closest = Infinity, last: { x: number; y: number; z: number } | null = null;
    for (let t = 0; t < seconds; t += 0.05) {
      herd.update(0.05, around);
      const one = herd.near()[0]!, y = walker.footing(one) + one.lift;
      if (last) jerk = Math.max(jerk, Math.hypot(one.x - last.x, y - last.y, one.z - last.z));
      last = { x: one.x, y, z: one.z };
      acts.set(one.climb!.act, (acts.get(one.climb!.act) ?? 0) + 1);
      if (one.lift > 2) high++;
      closest = Math.min(closest, Math.hypot(one.x - player.x, one.z - player.z));
      count++;
    }
    return { acts, high: high / count, jerk, closest };
  };
  it("większość czasu spędza wysoko, skacze między drzewami i zwisa, a czasem biega po trawie", () => {
    const { acts, high, jerk } = watch(600, { x: start.x + 60, z: start.z });
    expect(high).toBeGreaterThan(0.55);
    for (const act of ["sit", "hang", "leap", "run"]) expect(acts.get(act) ?? 0, act).toBeGreaterThan(5);
    // Nigdzie nie przeskakuje z miejsca na miejsce.
    expect(jerk).toBeLessThan(1);
  });
  it("co jakiś czas schodzi i drażni gracza, który stoi blisko", () => {
    const { acts, closest } = watch(240, { x: start.x + 25, z: start.z - 4 });
    expect(acts.get("tease") ?? 0).toBeGreaterThan(10);
    expect(closest).toBeLessThan(3);
  });
});

describe("ruch", () => {
  // Pusta równina: samo zachowanie, bez drzew i skał.
  const start = land.fields[1]!.start, walker = createWalker(land, []), dry = () => true;
  const meet = (kind: CreatureId, away: number) => createHerd(walker, dry, 1, [{ id: 0, kind, x: start.x + away, z: start.z, zone: 1 }]);
  it("spokojne zwierzę jest celem dopiero dla kogoś z bronią, a trafione ucieka", () => {
    const herd = meet("monkey", 1.5), around = { player: start, prey: true, caution: 1, isSafe: () => false, sneaking: true } as unknown as Parameters<typeof herd.update>[1];
    herd.update(0.01, around);
    expect(herd.foe(start)).toBeNull();
    const monkey = herd.foe(start, 0, Infinity)!;
    expect(monkey.spawn.kind).toBe("monkey");
    // Rzecz do zebrania leży bliżej niż zwierzę, więc ma pierwszeństwo.
    expect(herd.foe(start, 0, 0.5)).toBeNull();
    herd.stagger(monkey, start);
    expect(monkey.mood).toBe("flee");
  });
  it("pokonany po ostatnim ciosie już nie wstaje", () => {
    const herd = meet("wildBoar", 2), around = { player: start, prey: true, caution: 1, isSafe: () => false } as unknown as Parameters<typeof herd.update>[1];
    herd.update(0.1, around);
    const boar = herd.near()[0]!;
    herd.setSlain(() => true);
    herd.stagger(boar, start);
    expect(boar.mood).toBe("dead");
  });
  const around = (changes: Partial<Surroundings> = {}): Surroundings => ({ player: { x: start.x, z: start.z }, prey: true, isSafe: () => false, caution: 1, ...changes });
  const run = (herd: ReturnType<typeof createHerd>, seconds: number, look: (t: number) => Surroundings) => {
    const bites: Animal[] = [];
    for (let t = 0; t < seconds; t += 0.05) bites.push(...herd.update(0.05, look(t)));
    return bites;
  };
  it.each(hostile)("%s zauważa gracza, ostrzega, goni i gryzie z przerwami", (kind) => {
    const herd = meet(kind, 3.4);
    for (let i = 0; i < 80 && herd.near()[0]?.mood !== "alert"; i++) run(herd, 0.05, () => around());
    expect(herd.near()[0]!.mood).toBe("alert");
    const bites = run(herd, 12, () => around()).length;
    expect(bites).toBeGreaterThan(1);
    expect(bites).toBeLessThan(12 / (PACE.lunge + PACE.retreat) + 1);
  });
  it.each(kinds.filter((id) => !creatures[id].threat))("%s nigdy nie rani", (kind) => {
    const herd = meet(kind, 2);
    expect(run(herd, 20, () => around())).toEqual([]);
    expect(herd.foe({ x: start.x, z: start.z })).toBeNull();
  });
  /** Po ilu sekundach stworzenie zauważy gracza, który jest `away` metrów od niego, przed nim albo za plecami. */
  const noticed = (kind: CreatureId, away: number, behind: boolean, changes: Partial<Surroundings>, limit = 6) => {
    const herd = meet(kind, away);
    herd.update(0.001, around({ prey: false }));
    const one = herd.near()[0]!, heading = -Math.PI / 2 + (behind ? Math.PI : 0);
    for (let t = 0; t < limit; t += 0.05) {
      if (one.mood === "calm") Object.assign(one, { heading, rest: 9, goal: null, x: start.x + away, z: start.z });
      herd.update(0.05, around(changes));
      if (one.mood === "alert") return t;
    }
    return Infinity;
  };
  it("skradający się podejdzie od tyłu prawie każdego, a idący zwyczajnie nie", () => {
    for (const kind of hostile) {
      const { hearing, view } = creatures[kind].threat!;
      expect(noticed(kind, 3, true, {}), kind).toBeLessThan(3);
      if (view < 3) expect(noticed(kind, Math.max(2.6, hearing * SNEAK.noise + 0.2), true, { sneaking: true }), kind).toBe(Infinity);
      // Kto stoi za plecami bez ruchu, tego nie słychać.
      if (view < 3) expect(noticed(kind, 3, true, { sneaking: true, moving: false }), kind).toBe(Infinity);
    }
  });
  it("każdy wróg ma inne zmysły", () => {
    const still = { moving: false };
    // Zombi nie widzi, ale słyszy, a szkielet odwrotnie.
    expect(noticed("zombie", 6, false, still)).toBe(Infinity);
    expect(noticed("zombie", 6, false, {})).toBeLessThan(2);
    expect(noticed("skeleton", 7, false, still)).toBeLessThan(2);
    expect(noticed("skeleton", 7, true, {})).toBe(Infinity);
    // Nietoperz jest ślepy, a mumia idzie do światła.
    expect(noticed("bat", 4, false, still)).toBe(Infinity);
    expect(noticed("mummy", 6, false, { ...still, lit: true })).toBeLessThan(2);
    expect(noticed("mummy", 6, false, { ...still, lit: false })).toBe(Infinity);
    // Jaguar widzi z daleka, a skradanie daje więcej czasu.
    expect(noticed("jaguar", 5, false, { sneaking: true })).toBeGreaterThan(noticed("jaguar", 5, false, {}));
  });
  it("kto zniknie z oczu i ucichnie, o tym stworzenie zapomina", () => {
    const herd = meet("skeleton", 7);
    herd.update(0.001, around({ prey: false }));
    const one = herd.near()[0]!;
    one.aware = 0.8;
    one.rest = 99;
    one.heading = Math.PI / 2;
    run(herd, 3, () => around({ sneaking: true, moving: false }));
    expect(one.aware).toBe(0);
    expect(one.mood).toBe("calm");
  });
  it("płochliwe zwierzęta uciekają, a papuga odlatuje", () => {
    const herd = meet("parrot", 3), parrot = () => herd.near()[0]!;
    run(herd, 4, () => around());
    expect(parrot().lift).toBeGreaterThan(3);
    expect(Math.hypot(parrot().x - start.x, parrot().z - start.z)).toBeGreaterThan(8);
  });
  it("przed dzikiem, zombi i krokodylem da się uciec", () => {
    for (const kind of ["wildBoar", "zombie", "crocodile", "mummy"] as const) {
      const herd = meet(kind, 8);
      expect(run(herd, 12, (t) => around({ player: { x: start.x - t * WALK_SPEED, z: start.z } })).length).toBeLessThanOrEqual(1);
    }
  });
  it("przy ognisku, na tratwie i podczas innego ataku nic nie rusza na gracza", () => {
    const circle = (p: { x: number; z: number }) => Math.hypot(p.x - start.x, p.z - start.z) < 7;
    for (const calm of [around({ prey: false }), around({ isSafe: circle })]) for (const kind of hostile) {
      const herd = meet(kind, 9);
      expect(run(herd, 15, () => calm)).toEqual([]);
      if (calm.prey) expect(circle(herd.near()[0]!)).toBe(false);
    }
  });
  it("cios odrzuca, a pokonane znika i nie gryzie", () => {
    const herd = meet("skeleton", 3), player: Position = { x: start.x, z: start.z };
    run(herd, 1, () => around());
    for (let i = 0; i < 100 && !herd.foe(player); i++) run(herd, 0.05, () => around());
    const rival = herd.foe(player)!, before = Math.hypot(rival.x - start.x, rival.z - start.z);
    herd.stagger(rival, player);
    expect(Math.hypot(rival.x - start.x, rival.z - start.z)).toBeGreaterThan(before);
    herd.setSlain((spawn: Spawn) => spawn.id === 0);
    expect(herd.foe(player)).toBeNull();
    expect(run(herd, 5, () => around())).toEqual([]);
    expect(herd.near()).toEqual([]);
    herd.setSlain(() => false);
    run(herd, 0.5, () => around());
    expect(herd.near()).toHaveLength(1);
  });
  it("w labiryncie potwór nie wchodzi w ściany i traci gracza z oczu za rogiem", () => {
    const inside = createInterior(7, 4), maze = createWalker(inside, furnish(inside)), spawns = spawnInside(inside), herd = createHerd(maze, () => true, 1, spawns);
    for (const { x, z } of spawns) for (let t = 0; t < 6; t += 0.1) {
      herd.update(0.1, around({ player: { x: x + 3, z } }));
      for (const one of herd.near()) expect(inside.margin(one)).toBeGreaterThan(0.2);
    }
  });
});

describe("morze", () => {
  const swim = (changes: Partial<AtSea> = {}): AtSea => ({ player: { x: 0, z: 0 }, swimming: true, ship: null, shoreAt: () => -60, waveAt: () => 0, ...changes });
  const run = (life: ReturnType<typeof createSeaLife>, seconds: number, at: AtSea) => { let bites = 0; for (let t = 0; t < seconds; t += 0.05) if (life.update(0.05, at)) bites++; return bites; };
  it("rekin przypływa z daleka, krąży coraz bliżej, a dopiero potem gryzie", () => {
    for (const seed of [1, 7, 42]) {
      const life = createSeaLife(seed), gap = () => Math.hypot(life.near()[0]!.x, life.near()[0]!.z);
      expect(run(life, HUNT.soak + 0.5, swim())).toBe(0);
      // Widać go od razu, ale z daleka, i to tuż pod powierzchnią.
      expect(life.threatened()).toBe(true);
      expect(gap()).toBeGreaterThan(38);
      expect(run(life, HUNT.patience - 1, swim())).toBe(0);
      expect(life.near()[0]!.y).toBeGreaterThan(-1.2);
      expect(run(life, 12, swim())).toBe(1);
      // Potem długo nie wraca.
      expect(run(life, HUNT.back, swim())).toBe(0);
    }
  });
  it("przy brzegu i na lądzie nie gryzie, a z płycizny odpływa", () => {
    for (const calm of [swim({ shoreAt: () => -5 }), swim({ swimming: false }), swim({ swimming: false, ship: { heading: 0, speed: 4 } })]) for (const seed of [1, 7, 42]) {
      const life = createSeaLife(seed);
      expect(run(life, 200, calm)).toBe(0);
      expect(life.threatened()).toBe(false);
    }
    const life = createSeaLife(7);
    run(life, 9, swim());
    expect(run(life, 20, swim({ shoreAt: () => -5 }))).toBe(0);
    expect(life.near()).toEqual([]);
  });
  it("czasem kręci się przy pomoście i widać go, zanim ktoś wejdzie do wody", () => {
    // Brzeg biegnie wzdłuż osi x, a morze jest po stronie dodatnich z.
    const coast = swim({ swimming: false, shoreAt: (_, z) => -z }), seen = [...Array(12).keys()].filter((seed) => { const life = createSeaLife(seed); for (let t = 0; t < 240; t += 0.1) { life.update(0.1, coast); if (life.lurks()) { expect(life.near()[0]!.z).toBeGreaterThan(6); expect(life.threatened()).toBe(false); return true; } } return false; });
    expect(seen.length).toBeGreaterThan(5);
    const inland = createSeaLife(3);
    run(inland, 200, { ...coast, shoreAt: () => 60 });
    expect(inland.near()).toEqual([]);
  });
  it("dno widziane z góry łączy plażę z głębią", () => {
    const land = { heightAt: (_: number, z: number) => Math.max(-9, 1 - z * 0.1), shoreAt: (_: number, z: number) => -z };
    expect(floorAt(land, 0, 0)).toBeCloseTo(0.8);
    expect(floorAt(land, 0, 30)).toBeCloseTo(-2.2);
    expect(floorAt(land, 0, 400)).toBe(-20);
    for (let z = 0; z < 400; z += 2) expect(floorAt(land, 0, z + 2)).toBeLessThanOrEqual(floorAt(land, 0, z));
  });
  it("przy płynącej tratwie pojawiają się delfiny, skaczą i odpływają", () => {
    const life = createSeaLife(7), ship = { heading: 0, speed: 4 }, player = { x: 0, z: 0 };
    let highest = -9, seen = 0;
    for (let t = 0; t < 40; t += 0.05) {
      player.z += 4 * 0.05;
      life.update(0.05, swim({ swimming: false, ship, player }));
      for (const one of life.near()) { highest = Math.max(highest, one.y!); seen = Math.max(seen, life.near().length); }
    }
    expect(seen).toBe(3);
    expect(highest).toBeGreaterThan(0.7);
    player.z += 0;
    run(life, 20, swim({ swimming: false, ship, player }));
    expect(life.near()).toEqual([]);
  });
  it.each(wrecks.map((_, wreck) => [wreck] as const))("wrak %i: barakudy i mureny ranią, a manty i żółwie nie", (wreck) => {
    const sea = createUnderwater(7, wreck), diver = createDiver(sea), moray = sea.items.find(({ kind }) => kind === "moray")!;
    expect(diver.hazardAt(whereIs(moray, sea, 2), 2)).not.toBeNull();
    const barracudas = sea.items.filter(({ kind }) => kind === "barracuda");
    expect(barracudas.length > 0).toBe(wreck > 0);
    const look = visitorsOf(sea);
    for (let t = 0; t < 200; t += 5) {
      for (const o of barracudas) expect(whereIs(o, sea, t).y).toBeLessThan(-2.5);
      for (const one of look(t)) {
        expect(creatures[one.spawn.kind].threat).toBeUndefined();
        expect(one.y!).toBeLessThan(-0.8);
        expect(one.y!).toBeGreaterThan(sea.heightAt(one.x, one.z));
        expect(Math.hypot(one.x - sea.center.x, one.z - sea.center.z)).toBeLessThan(DIVE_RADIUS);
      }
    }
  });
});

describe("polowanie i proste włócznie", () => {
  const with_ = (hand: "knife" | "stickSpear" | "bambooSpear" | "spear", extra = {}) => game({ hand, inventory: [{ id: hand, quantity: 1 }], ...extra });
  it("spokojne zwierzę da się upolować nożem i zostaje z niego tusza", () => {
    let state = with_("knife");
    for (let i = 0; i < 6 && hurtOf(state, { id: 4, kind: "capybara", zone: 0 }) < 35; i++) state = hitCreature(state, { id: 4, kind: "capybara", zone: 0 }).state;
    expect(state.dropped.map(({ itemId }) => itemId)).toEqual(["capybaraCarcass"]);
    expect(rejection(hitCreature(state, { id: 4, kind: "capybara", zone: 0 }))).toBe("alreadyGathered");
  });
  it("bez sił cios jest słabszy, ale zawsze można się bronić przed krokodylem", () => {
    const beast = { id: 0, kind: "crocodile" as const, zone: 0 }, sum = (stamina: number) => Array.from({ length: 30 }, (_, rng) => hurtOf(hitCreature(with_("knife", { stamina, rng }), beast).state, beast)).reduce((a, b) => a + b, 0);
    expect(sum(2)).toBeGreaterThan(0);
    expect(sum(2)).toBeLessThan(sum(100) * 0.7);
  });
  it("kij jest najkrótszy, bambus najdłuższy, a prawdziwa włócznia najmocniejsza", () => {
    expect(lungeOf("stickSpear")).toBeLessThan(lungeOf("spear"));
    expect(lungeOf("bambooSpear")).toBeGreaterThan(lungeOf("spear"));
    expect(items.stickSpear.strike!).toBeLessThan(items.bambooSpear.strike!);
    expect(items.bambooSpear.strike!).toBeLessThan(items.spear.strike!);
    for (const id of ["stickSpear", "bambooSpear"] as const) expect(eventsOf(shoot(with_(id)), "shot")).toEqual([{ type: "shot", itemId: id }]);
  });
});

describe("walka ma pierwszeństwo", () => {
  it("drzewa ścina tylko siekiera trzymana w ręce", () => {
    const bag = [{ id: "axe" as const, quantity: 1 }, { id: "spear" as const, quantity: 1 }], tree = { id: 1, kind: "tree" as const };
    for (const hand of [null, "spear"] as const) expect(rejection(gather(game({ inventory: bag, hand }), tree))).toBe("needsAxe");
    expect(rejection(gather(game({ inventory: bag, hand: "axe" }), tree))).toBeUndefined();
    expect([ignores({ hand: "spear" }, "tree"), ignores({ hand: "spear" }, "bambooClump"), ignores({ hand: "knife" }, "bambooClump"), ignores({ hand: "spear" }, "stone"), ignores({ hand: "axe" }, "tree")]).toEqual([true, true, false, false, false]);
  });
  it("nocny łowca od razu wie, gdzie jest gracz", () => {
    expect([wake({ id: 1, kind: "wildBoar", x: 0, z: 0, zone: 0, stalker: true }).mood, wake({ id: 1, kind: "wildBoar", x: 0, z: 0, zone: 0 }).mood]).toEqual(["alert", "calm"]);
  });
});
