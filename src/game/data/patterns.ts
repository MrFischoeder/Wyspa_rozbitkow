import type { RecipeId } from "./recipes";

// Układy na siatce craftingu. Litera to kolejny składnik receptury (a to pierwszy), kropka to puste pole, a ukośnik zaczyna nowy rząd.
// Zamienniki używają tego samego układu, chyba że mają własny: wtedy jest lista, w kolejności zestawów.
// Układu nie mają tylko dania z ogniska, trójnogu i kuchni: te gotują się w garnku albo pieką na patyku.
export const patterns: Partial<Record<RecipeId, string | readonly string[]>> = {
  stick: "a", chopSticks: "a", splitLog: "a", trunkPlank: "a", sledge: "aaa/.b./.b.", fiber: "a", twine: "aaa", rope: "a/a/a", thread: "a", agaveFiber: "a/a", crankedFiber: "aaa", scrapedHide: "a", rack: "aba/aba/a.a", blade: "aa", weave: "aa/aa", plank: "a", canvas: "aa/aa/aa", sailcloth: "aaa/b.b", sealant: "aa/bb",
  rawRubber: "a.a/.b.", rubber: "a", fins: "a.a/a.b/..b", hideFins: "a.a/bcb",
  brick: "aa/b.", charcoal: "a", compost: "aaa/aaa", sawnPlank: "a", metal: "aa", nails: "a", sheet: "a/a", wire: "ab", salt: "aa", jar: "a.a/.b.",
  cable: "aaa/.b.", fuel: "aaa/.b./c.c", engine: "bbb/.a./c.d", map: "a/b",
  knife: "a/c/b", woodShield: "aaa/.b.", axe: "ab/cb", hammer: "aca/.b.", fishingRod: "ab/ab/.c", torch: "b/a", resinTorch: ".c./b.b/aaa", pickaxe: "aba/cbc", shovel: "b./c./aa",
  shellBlade: "a", carveStick: "a/a", fireSteel: "a/b", tinder: "a/b",
  needle: "a", compass: "a/b/c", pot: "a.a/.a./.b.", bucket: ".b./a.a/.a.", canister: "a", coat: "aca/b.b/.a.", barkArmor: "a.a/aba/aba", hideCap: "a/b", waterskin: "b/a/b", sealedSkin: "b/a", sandals: "b.b/.a.", hideBoots: "b.b/a.a", hideJacket: "a.a/bab", hideGloves: ".a./b.b", ropeBelt: "aba", belt: ".b./aaa", sheath: "a./a./b.", beltPouch: "a.b", knifeBelt: "a/b/c", pouchBelt: "b.b/.a./.c.", pouchKnifeBelt: ["b.b/.a./.c.", "a/b/c"], bigBelt: "bab/.c.", bigKnifeBelt: ["bab/.c.", "a/b/c"], hidePants: "aaa/b.b", pocketJacket: ".b./cac", headlamp: "cac/.b.", sack: "b/a", diveBag: "cbc/a.a", pocketVest: "aba/bcb", hideArmor: "aba/bab",
  helmet: "a/b", plateArmor: "cac/aba", medkit: "aba", bandage: ["aaa", "a"], poultice: "aa/b.", salve: "aa/b.", antidote: "a.a/.b.", herbBandage: "a.a/b.b", mintTea: "aa/.b", toadDrops: "a.b/.c.", strongBrew: "aba/.c.", nightSalve: "aca/b.b/.c.", elixir: "aca/bdb/.e.", strongAntidote: "bab/.c.", moonElixir: "aba/c.c/.d.", girderSteel: "aa", metalKnife: ".a/b.", metalAxe: "aa/.b", metalPickaxe: "aba/.b.", metalShovel: "a/b", metalSpear: "a./bc/b.",
  obsidianBlade: "a", obsidianKnife: "a/c/b", obsidianAxe: "aa/cb/.b", obsidianClub: "bab/bab/dc.", obsidianArrow: "b/a/c",
  saw: "ab", pliers: "a.a", wrench: "a/a", crowbar: "a./.a", spear: "c/b/a", stickSpear: "a/a", bambooSpear: "a/a", bow: ["ab/a./ab", "ab/ab"], arrow: "b/a/c", crossbow: "bab/dcd/.a.", bolt: "a/b", speargun: "b.b/cac/.d.",
  harpoon: ".c./bab/.a.", snorkel: "a./bc/b.",
  shelter: ".b./bab/aca", campfire: ".a./aaa", fireRing: "aaa/a.a/aaa", spit: "a.a/a.a", pier: "bcb/a.a",
  workshop: "aaa/bcb", loom: "aca/a.a/bbb", tailor: "aca/b.b", kiln: "aaa/a.a/bbb", collector: "bbb/aca", kitchen: "cdc/bab/a.a", dryer: "aba/c.c/a.a", tripod: ".c./a.a/bbb",
  oven: "aaa/aba/aca", bed: "aba/aba", composter: "a.a/aba", waterHole: ".a./a.a", dugWell: ".a./a.a/.a.", well: "cbc/ded/aba", forge: "aca/a.a/bbb", drafting: "aac/b.b", electrics: "bcb/aaa", decorticator: "aba/bcb/ada", refinery: "bcb/ada/a.a", solar: ".a./dcd/beb",
  lamp: ".a./bcb/.d.", pump: "bab/ccc", compressor: "bdb/cac", tower: "afa/bcb/ded", radio: "cac/bdb/eee",
  strongChest: "aca/b.b/aca", bunk: "bbb/aca", cot: "bab/aca/a.a", backpack: "bab/aaa", palmBasket: "aba/a.a/aba", bigSack: "c/a/b", hidePack: "aca/bab/bab", basket: "a.a/aba", cellar: "ccc/aba/aaa", granary: "ddd/aca/b.b", woodshed: "ddd/bcb/aaa", chest: "aba/a.a",
  woodBarrel: "aba/aca/aba", metalBarrel: "bab/a.a",
  castNet: "aaa/b.b", snare: ".a./b.b", pit: "aba/bab", cage: "aba/bab", net: "bab/aaa", palisade: "aba", gate: "aba/.c.", spikes: "a.a/.b./a.a", watchtower: "bbb/aca/a.a", bell: "bcb/.a.",
  fishOnStick: "b/a", lobsterOnStick: "b/a", meatOnStick: "b/a", potatoOnStick: "b/a", cornOnStick: "b/a", rawSkewer: "b/c/a",
  smokedFish: "a/b", smokedMeat: "aa/bb", cornBread: "aa/b.", roast: "ab/ba", driedFruit: "aa", saltedFish: "aba", saltedMeat: "aba", pickles: ".b./a.a/.c.",
};
