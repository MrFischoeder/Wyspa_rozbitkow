/** Zamki w lochach fortu, w kolejności otwierania. Każdy ma swój klucz, który leży przed jego bramą. */
export type LockId = 0 | 1;
export const locks: readonly { key: string; with: string; gate: string; icon: string }[] = [
  { key: "Żelazny klucz", with: "Żelaznym kluczem", gate: "Krata z kłódką", icon: "🗝️" },
  { key: "Klucz kapitana", with: "Kluczem kapitana", gate: "Wrota kapitana", icon: "🔑" },
];
