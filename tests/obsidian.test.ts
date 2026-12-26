import { expect, it } from "vitest";
import { craft, gather } from "../src/game/actions";
import { ERUPTION } from "../src/game/data/balance";
import { CRATER_ZONE, fromCrater } from "../src/game/eruption";
import { hitCreature } from "../src/game/fight";
import { loadGame, saveGame } from "../src/game/save";
import { landShot, readyShooter, shoot } from "../src/game/shooting";
import { passTime } from "../src/game/turn";
import { buryRocks, coolRocks, FINDS, ROCKS } from "../src/game/tides";
import { createLand } from "../src/world/field";
import { scatterField } from "../src/world/fieldItems";
import { findsOn } from "../src/world/finds";
import { eventsOf, game, memoryStore } from "./helpers";

const land = createLand(7), slot = (id: string, quantity = 1, wear?: number) => ({ id: id as "stick", quantity, ...(wear !== undefined && { wear }) });
const rocksOn = (zone: number, day: number) => findsOn(land, zone, scatterField(land, zone), { storms: 0, day, eruptions: [{ id: 2, day: 10 }] }).filter(({ kind }) => kind === "fallenObsidian");

it("po erupcji leżą skały, najwięcej przy wulkanie, a potem zapadają się i zarastają", () => {
  const fresh = rocksOn(CRATER_ZONE, 10), old = rocksOn(CRATER_ZONE, 28), far = rocksOn(0, 10);
  expect(fresh.length).toBeGreaterThan(far.length);
  expect(far).toHaveLength(ERUPTION.boulders.find(({ within }) => fromCrater(land.fields[0]!.center) < within)!.count);
  fresh.forEach((rock, i) => {
    expect(old[i]).toMatchObject({ id: rock.id, x: rock.x, z: rock.z });
    expect(old[i]!.y).toBeLessThan(land.heightAt(rock.x, rock.z));
    expect(old[i]!.tint).toBeGreaterThan(rock.tint);
  });
  expect(rocksOn(CRATER_ZONE, 10 + ERUPTION.gone)).toEqual([]);
});

it("koniec erupcji zostawia skały, które da się zapisać, a stare kiedyś znikają z pamięci", () => {
  const state = structuredClone(game({ volcano: 5 - ERUPTION.lasts })), turn = { state, events: [] };
  passTime(turn, 10);
  expect(turn.state.eruptions).toEqual([{ id: 0, day: state.day }]);
  const store = memoryStore();
  saveGame(store, turn.state);
  expect(loadGame(store)?.eruptions).toEqual(turn.state.eruptions);
  const later = { state: structuredClone(game({ day: 40, eruptions: [{ id: 9, day: 40 - ERUPTION.gone }, { id: 0, day: 30 }], gathered: { 3: [5, FINDS.rocks + 9 * ROCKS.each + 1, FINDS.rocks + 1] } })), events: [] };
  buryRocks(later);
  expect(later.state.eruptions).toEqual([{ id: 0, day: 30 }]);
  expect(later.state.gathered[3]).toEqual([5, FINDS.rocks + 1]);
  coolRocks(later);
  expect(later.state.eruptions.at(-1)).toEqual({ id: 1, day: 40 });
});

it("skałę łupie się młotkiem, a z obsydianu robi się ostrza i lepsze narzędzia", () => {
  const rock = { id: FINDS.rocks, kind: "fallenObsidian" as const };
  expect(eventsOf(gather(game(), rock), "actionRejected")).toHaveLength(1);
  const { state } = gather(game({ inventory: [slot("hammer")] }), rock);
  expect(state.dropped.filter(({ itemId }) => itemId === "obsidian").length).toBeGreaterThan(0);
  const blades = craft(game({ inventory: [slot("hammer"), slot("obsidian")] }), "obsidianBlade").state.inventory;
  expect(blades).toContainEqual({ id: "obsidianBlade", quantity: 2 });
  const knife = craft(game({ inventory: [slot("obsidianBlade"), slot("stick"), slot("resin")] }), "obsidianKnife").state.inventory;
  expect(knife).toEqual([{ id: "knife", quantity: 1, wear: -100, make: "obsidian", apart: 1 }]);
});

it("obsydian rani mocniej, a łuk bierze najpierw lepsze strzały", () => {
  const boar = { id: 900, kind: "wildBoar" as const }, hurt = (wear: number, hand = "axe") => eventsOf(hitCreature(game({ inventory: [slot(hand, 1, wear)], hand: hand as "axe" }), boar), "creatureHit")[0]!.left;
  expect(hurt(-100)).toBeLessThan(hurt(0));
  expect(hurt(0, "obsidianClub")).toBeLessThan(hurt(-100));
  let state = game({ hand: "bow", inventory: [slot("bow"), slot("arrow", 5), slot("obsidianArrow", 2)] });
  expect(readyShooter(state)?.ammo).toBe("obsidianArrow");
  expect(eventsOf(shoot(state), "shot")[0]).toMatchObject({ itemId: "obsidianArrow" });
  const shot = (id: "arrow" | "obsidianArrow") => eventsOf(hitCreature(state, boar, { shot: { by: "bow", with: id, pull: 1 } }), "creatureHit")[0]!.left;
  expect(shot("obsidianArrow")).toBeLessThan(shot("arrow"));
  let broke = 0;
  for (let i = 0; i < 8; i++) { const result = landShot(state, { itemId: "obsidianArrow", site: null, x: i, y: 0, z: 0 }); state = result.state; broke += eventsOf(result, "shotBroke").length; }
  expect(broke).toBe(1);
});
