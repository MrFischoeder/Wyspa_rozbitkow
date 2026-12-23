import { describe, expect, it } from "vitest";
import { hold } from "../src/game/actions";
import { gatherNodes } from "../src/game/data/nodes";
import { openSeaAt } from "../src/game/data/wrecks";
import { readyShooter, shoot, waterWeapon } from "../src/game/shooting";
import { atSurface, createDiver, createUnderwater, DIVE_LOOK, swimWay } from "../src/world/underwater";
import { game, rejection, seeds } from "./helpers";

const ahead = { x: 0, y: -1 }, one = (id: "harpoon" | "speargun" | "spear") => ({ id, quantity: 1 });

describe("swobodne nurkowanie", () => {
  it("płynie się tam, gdzie patrzy gracz", () => {
    expect(swimWay(ahead, 0.24)).toMatchObject({ y: -1 });
    expect(Math.abs(swimWay(ahead, 0.24).lift)).toBe(0);
    expect(swimWay(ahead, 1.1).lift).toBeLessThan(-0.9);
    expect(swimWay(ahead, -0.9).lift).toBeGreaterThan(0.9);
    // Do tyłu płynie się dokładnie w przeciwną stronę.
    expect(swimWay({ x: 0, y: 1 }, 1.1).lift).toBeCloseTo(-swimWay(ahead, 1.1).lift);
    // W miejscu i w bok nic nie ciągnie w dół.
    expect(Math.abs(swimWay({ x: 1, y: 0 }, 1.1).lift)).toBe(0);
  });
  it("patrząc w dół dopływa się do dna, a patrząc w górę do powierzchni", () => {
    const sea = createUnderwater(7, openSeaAt({ x: 900, z: 400 })), diver = createDiver(sea);
    let at = { ...sea.start, y: -0.6 };
    const go = (pitch: number, seconds: number) => { const { y, lift } = swimWay(ahead, pitch); for (let t = 0; t < seconds; t += 0.05) at = diver.step(at, { x: 0, z: y }, lift, 0.05, false); };
    go(1.1, 12);
    expect(at.y).toBeLessThan(-sea.depth + 3);
    go(-1.1, 20);
    expect(atSurface(at.y)).toBe(true);
  });
  it("zwykły widok zza pleców nie wciąga pod wodę", () => expect(DIVE_LOOK).toBeGreaterThan(0.4));
});

describe("broń w wodzie", () => {
  it("po harpun i podwodną kuszę da się sięgnąć w wodzie, a po włócznię nie", () => {
    const wet = game({ swimming: true, position: { x: 900, z: 400 }, hand: "spear", inventory: [one("spear"), one("harpoon"), one("speargun")] });
    expect(waterWeapon(wet)).toBe("speargun");
    const armed = hold(wet, "speargun").state;
    expect(armed.hand).toBe("speargun");
    expect(waterWeapon(armed)).toBeNull();
    expect(readyShooter(armed)?.ammo).toBe("speargun");
    expect(shoot(armed).state.inventory).toHaveLength(3);
    expect(rejection(hold(wet, "spear"))).toBe("swimming");
    expect(waterWeapon({ ...wet, swimming: false })).toBeNull();
  });
});

describe("małże", () => {
  it("leżą na każdym dnie poza wrakami i czasem mają perłę", () => {
    for (const seed of seeds(5)) expect(createUnderwater(seed, openSeaAt({ x: 900, z: 400 })).items.some(({ kind }) => kind === "clam")).toBe(true);
    expect(gatherNodes.clam).toMatchObject({ needs: "knife", extra: { id: "pearl", min: 0, max: 1 } });
  });
});
