import type { CSSProperties } from "react";
import type { CatalogItem } from "@/features/catalog/domain/catalog-item";
import { dayLabel, departureOf, formatVbucks, shopHeadline, shortName, vbucksSaved, type PublicationDesign } from "../domain/publication";
import type { Brand, Picture } from "./publication-assets";

/** Vertical 4:5: el formato que más espacio ocupa en Facebook e Instagram. */
export const PUBLICATION_WIDTH = 1080;
export const PUBLICATION_HEIGHT = 1350;
export const SIDE = 56;
export const CONTENT = PUBLICATION_WIDTH - SIDE * 2;
export const LIME = "#d6ff45";
export const INK = "#090c19";

export type Entry = Readonly<{ item: CatalogItem; picture: Picture }>;
export type StyleProps = Readonly<{ design: PublicationDesign; entries: readonly Entry[]; brand: Brand; now: Date }>;

/** La letra más grande con la que el texto cabe en `lines` renglones. El ancho por letra es el de Barlow Condensed en mayúsculas. */
export function fitText(text: string, width: number, lines: number, sizes: readonly number[]): number {
  return sizes.find((size) => {
    const perLine = Math.floor(width / (size * 0.45));
    let used = 1, length = 0;
    for (const word of text.split(/\s+/)) {
      if (word.length > perLine) return false;
      if (length && length + 1 + word.length > perLine) { used += 1; length = word.length; }
      else length += (length ? 1 : 0) + word.length;
    }
    return used <= lines;
  }) ?? sizes[sizes.length - 1];
}

export function contain(picture: Picture, width: number, height: number) {
  const scale = Math.min(width / picture.width, height / picture.height);
  return { width: Math.round(picture.width * scale), height: Math.round(picture.height * scale) };
}

/** Va encima del personaje: recortar la imagen no la quita. */
export function Watermark({ left, top, size }: { left: number; top: number; size: number }) {
  const width = size * 9;
  return <div style={{ position: "absolute", display: "flex", justifyContent: "center", left: left - width / 2, top: top - size / 2, width, fontSize: size, lineHeight: 1, letterSpacing: 1, color: "rgba(255,255,255,.42)", textShadow: "0 1px 3px rgba(0,0,0,.5)", transform: "rotate(-18deg)" }}>SIGFRIEDLOOTBOX</div>;
}

export const line: CSSProperties = { display: "flex", textTransform: "uppercase" };

/** Lo que dice el encabezado, igual en todos los estilos. */
export function headlineOf({ design, entries, now }: Pick<StyleProps, "design" | "entries" | "now">): { first: string; second: string; detail: string } {
  const items = entries.map((entry) => entry.item);
  const [item] = items;
  const until = departureOf(item, now);
  if (design === "leaving") return { first: items.length === 1 ? "Se va" : "Se van", second: until?.day ?? until?.date ?? "pronto", detail: until ? `Hasta las ${until.time}, hora de México` : "" };
  if (design === "featured") return { first: item.type, second: titleOf(item), detail: until ? `Hasta el ${until.date}` : "" };
  return { first: `${shopHeadline(items, now)} en`, second: "la tienda", detail: dayLabel(now) };
}

/** En «Destacado» el nombre va junto al precio: el título no lo repite. */
export const featuredTitle = (item: CatalogItem) => item.type === "Lote" ? "Lote destacado" : "Destacado";

/** «Lote BLEACH» → «BLEACH»: el tipo ya se dice aparte. */
export function titleOf(item: CatalogItem): string {
  const name = shortName(item.name);
  return item.type === "Lote" ? name.replace(/^Lote\s+(de\s+)?/i, "") || name : name;
}

export function savingOf(item: CatalogItem): string {
  const saved = vbucksSaved(item);
  return saved ? `Ahorra ${formatVbucks(saved)} pavos` : `${formatVbucks(item.finalPriceVbucks)} pavos`;
}

/** Renglones parejos: ningún objeto queda solo mientras haya con quién acompañarlo. */
export function rowsOf<T>(entries: readonly T[]): T[][] {
  const first = entries.length <= 3 ? entries.length : Math.floor(entries.length / 2);
  return [entries.slice(0, first), entries.slice(first)].filter((row) => row.length).map((row) => [...row]);
}

export const PRICE_NOTE = "Precios en pesos mexicanos (MXN)";

export function BrandName({ brand, size, accent }: { brand: Brand; size: number; accent: string }) {
  return <div style={{ display: "flex", alignItems: "center", fontSize: size }}>
    {/* eslint-disable-next-line @next/next/no-img-element -- Satori dibuja <img>, no next/image. */}
    <img src={brand.logo} width={size * 1.7} height={size * 1.7} alt="" style={{ marginRight: size * 0.3, objectFit: "contain" }} />
    <span>Sigfried</span><span style={{ color: accent }}>LootBox</span>
  </div>;
}
