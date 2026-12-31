/** Los mismos colores por rareza que `catalog-experience.css`. El dibujante no entiende `color-mix`. */
const RARITY: readonly (readonly [RegExp, string])[] = [
  [/leyendas/i, "#6f63ff"], [/sombras/i, "#8d83a8"], [/marvel/i, "#e5484d"], [/dc/i, "#3b7bf0"], [/star wars/i, "#f2c230"],
  [/ídolos/i, "#14c3d6"], [/legend/i, "#f0962e"], [/poco|uncommon/i, "#3fbf78"], [/raro|rare/i, "#2aa5ea"], [/épico|epic/i, "#a855f7"],
];
const BASE = "#0b1022";

export function mix(color: string, other: string, share: number): string {
  const channel = (value: string, at: number) => Number.parseInt(value.slice(at, at + 2), 16);
  return `#${[1, 3, 5].map((at) => Math.round(channel(color, at) * share + channel(other, at) * (1 - share)).toString(16).padStart(2, "0")).join("")}`;
}

export function rarityColor(rarity: string): string {
  return RARITY.find(([pattern]) => pattern.test(rarity))?.[1] ?? "#6b78c4";
}

export function rarityBackground(rarity: string): string {
  const color = rarityColor(rarity);
  return `radial-gradient(circle at 50% 80%, ${mix(color, "#ffffff", 0.85)} 0%, ${mix(color, BASE, 0.72)} 45%, ${mix(color, BASE, 0.25)} 100%)`;
}
