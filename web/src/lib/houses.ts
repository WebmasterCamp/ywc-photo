// The 10 YWC21 houses. Names are saved as "<nickname> <CODE>", e.g. "วิน HIE".
export const HOUSES: Record<string, string> = {
  ARA: "Aramaic", CNF: "Cuneiform", DEV: "Devanagari", HEL: "Hellenic", HGL: "Hangul",
  HIE: "Hieroglyphic", HNZ: "Hànzì", HRG: "Hiragana", LAT: "Latin", PHO: "Phoenician",
};

export const houseLogo = (code: string) => (HOUSES[code] ? `/houses/${code}.webp` : null);

/** "วิน HIE" → "HIE" (only known house codes count). */
export function houseOf(name: string | null): string | null {
  const last = name?.trim().split(" ").at(-1);
  return name?.includes(" ") && last && HOUSES[last] ? last : null;
}
