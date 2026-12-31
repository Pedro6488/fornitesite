import { getCatalogCategory } from "@/features/catalog/application/catalog-query";
import type { CatalogItem } from "@/features/catalog/domain/catalog-item";
import { isNewItem, isPublishable, leavesWithinDay } from "./publication";

/** La tienda en varias imágenes: qué objetos entran y cómo se reparten. La música no entra. */
export type BoardScope = "new" | "all" | "leaving";

/** Secciones que la tienda no anuncia. */
const SKIPPED_SECTIONS = new Set(["tienda de papeles"]);

export const BOARD_SCOPES: Record<BoardScope, { label: string; hint: string; title: string; match: (item: CatalogItem, now: Date) => boolean }> = {
  new: { label: "Lo nuevo", hint: "Lo que entró con el último cambio de tienda.", title: "Lo nuevo", match: isNewItem },
  all: { label: "Tienda completa", hint: "Todo lo que se puede comprar hoy.", title: "Tienda completa", match: () => true },
  leaving: { label: "Lo que se va", hint: "Lo que sale de la tienda en las próximas 24 horas.", title: "Se va de la tienda", match: leavesWithinDay },
};

/** Cuántos objetos caben en un póster: el grande y 8 tarjetas. */
export const BOARD_PAGE_SIZE = 9;
/** Con menos objetos una sección no llena un póster: se junta con las demás chicas. */
const OWN_POSTER = 3;
const OTHERS = "Más de la tienda";

/** Un póster: una sección, o una parte de ella. `hero` va en grande a un lado y no se repite en las tarjetas (`items`); nunca es un lote. */
export type PosterPage = Readonly<{ title: string; part: number; parts: number; hero: CatalogItem | null; items: readonly CatalogItem[] }>;

/** La tienda completa serían demasiados pósteres: va en cuadrícula compacta. */
export const BOARD_COLUMNS = 6;
export const BOARD_ROWS = 4;
/** Un tramo de una sección dentro de un renglón. */
export type BoardGroup = Readonly<{ title: string; items: readonly CatalogItem[] }>;
export type GridPage = readonly (readonly BoardGroup[])[];
export type BoardPage = Readonly<{ layout: "poster"; poster: PosterPage } | { layout: "grid"; rows: GridPage }>;

export function boardItems(scope: BoardScope, items: readonly CatalogItem[], now: Date): CatalogItem[] {
  return items.filter((item) => isPublishable(item, now) && getCatalogCategory(item) !== "Música" && !SKIPPED_SECTIONS.has(item.collaboration?.trim().toLowerCase() ?? "") && BOARD_SCOPES[scope].match(item, now));
}

const weight = (item: CatalogItem) => item.type === "Lote" ? 0 : item.type === "Atuendo" ? 1 : 2;

/** Cada póster abre con el lote, siguen los atuendos y al final lo demás. */
const showcaseOrder = (items: readonly CatalogItem[]) =>
  items.toSorted((left, right) => weight(left) - weight(right) || (right.priceMxn ?? 0) - (left.priceMxn ?? 0));

const heroRank = (item: CatalogItem) => item.type === "Atuendo" ? 0 : item.type === "Gesto" || item.type.startsWith("Mochila") ? 1 : 2;

/** Parte en trozos parejos. */
function split<T>(list: readonly T[], parts: number): T[][] {
  return Array.from({ length: parts }, (_, part) => list.slice(Math.round(part * list.length / parts), Math.round((part + 1) * list.length / parts)));
}

/** Las secciones, en el orden de la tienda. */
function shopSections(scope: BoardScope, items: readonly CatalogItem[], now: Date): Map<string, CatalogItem[]> {
  const ordered = boardItems(scope, items, now).toSorted((left, right) =>
    (left.shopLayoutIndex ?? 999) - (right.shopLayoutIndex ?? 999) || (right.shopLayoutRank ?? 0) - (left.shopLayoutRank ?? 0));
  const sections = new Map<string, CatalogItem[]>();
  for (const item of ordered) {
    const title = item.collaboration?.trim() || OTHERS;
    sections.set(title, [...(sections.get(title) ?? []), item]);
  }
  return sections;
}

/** Las secciones comparten renglón cuando caben, para que una de un solo objeto no deje un renglón casi vacío. */
function gridPages(sections: Map<string, CatalogItem[]>): GridPage[] {
  const rows: BoardGroup[][] = [];
  let free = 0;
  for (const [title, list] of sections) {
    for (let start = 0; start < list.length;) {
      if (!free) { rows.push([]); free = BOARD_COLUMNS; }
      const part = list.slice(start, start + free);
      rows[rows.length - 1].push({ title, items: part });
      start += part.length;
      free -= part.length;
    }
  }
  return Array.from({ length: Math.ceil(rows.length / BOARD_ROWS) }, (_, page) => rows.slice(page * BOARD_ROWS, (page + 1) * BOARD_ROWS));
}

/** Las secciones muy chicas se juntan al final. */
function posterPages(sections: Map<string, CatalogItem[]>): PosterPage[] {
  const own = [...sections].filter(([title, list]) => title !== OTHERS && list.length >= OWN_POSTER);
  const rest = [...sections].filter(([title, list]) => title === OTHERS || list.length < OWN_POSTER).flatMap(([, list]) => list);
  return [...own, ...(rest.length ? [[OTHERS, rest] as const] : [])].flatMap(([title, list]) => {
    const ordered = showcaseOrder(list);
    const parts = Math.ceil(ordered.length / BOARD_PAGE_SIZE);
    // Un lote en grande no se ve completo: van atuendos y, si faltan, gestos o mochilas. Uno por póster.
    const heroes = ordered.filter((item) => item.type !== "Lote").toSorted((left, right) => heroRank(left) - heroRank(right)).slice(0, parts);
    const chunks = split(ordered.filter((item) => !heroes.includes(item)), parts);
    return chunks.map((chunk, index) => ({ title, part: index + 1, parts, hero: heroes[index] ?? null, items: chunk }));
  });
}

export function boardPages(scope: BoardScope, items: readonly CatalogItem[], now: Date): BoardPage[] {
  const sections = shopSections(scope, items, now);
  return scope === "all"
    ? gridPages(sections).map((rows) => ({ layout: "grid", rows }))
    : posterPages(sections).map((poster) => ({ layout: "poster", poster }));
}
