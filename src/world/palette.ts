import type { BiomeId } from "../game/data/zones";

/** Wszystkie kolory świata w jednym miejscu. */
export const palette = {
  skyTop: 0x4fa9d8, skyHorizon: 0xf7e3bf, sun: 0xfff0d0, skyLight: 0xdff1ff, groundLight: 0x8a7a55,
  seaDeep: 0x1b6f9c, seaMid: 0x2aa3b8, seaShallow: 0x7fdccb, freshWater: 0x4fc3dc, foam: 0xffffff,
  sand: 0xf3d99b, wetSand: 0xd8b87a, seabed: 0xc9b27a, rock: 0x948a83, rockDark: 0x6d6663, mist: 0xb2c7d2, mistGlow: 0x9fb8c6, cloud: 0xf7fafa,
  caveDark: 0x15161c,
  trunk: 0x9a6b43, trunkDark: 0x6b4a33, palmLeaf: 0x4fa848, jungleLeaf: 0x2f8444, jungleLeafLight: 0x55a63f,
  bambooStem: 0xb5c95a, bambooLeaf: 0x86b53c, mangroveLeaf: 0x6f8f45, bush: 0x4b9443, grass: 0x9ccb4e,
  petals: [0xf0476b, 0xffc83d, 0xffffff, 0xb465e0, 0xff8a3c],
  plank: 0xb0804f, plankDark: 0x7f5836, sail: 0xf4ead2,
  skin: 0xe6ac7c, shirt: 0xe4572e, trousers: 0x35506b, hat: 0xf0cf7a, hatBand: 0x8c4a2f, marker: 0xfff3b0,
} as const;

export const groundColor: Record<BiomeId, number> = {
  beach: 0xf3d99b, palm: 0xc3cf78, jungle: 0x3f8a43, rocks: 0xa39a90, waterfall: 0x5aa84e, lake: 0x7dba58, hill: 0x93a85a,
  bamboo: 0xa9c25a, mangrove: 0x7d7a4c, cave: 0x7f8a68, meadow: 0x9dcc52, canyon: 0xcf8a55, cliff: 0xb7bd78,
};
