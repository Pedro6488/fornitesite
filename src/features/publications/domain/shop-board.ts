import { getCatalogCategory } from "@/features/catalog/application/catalog-query";
import type { CatalogItem } from "@/features/catalog/domain/catalog-item";
import { isNewItem, isPublishable, leavesWithinDay } from "./publication";

/** La tienda en varias imágenes: qué objetos entran y cómo se reparten. La música no entra. */
export type BoardScope = "new" | "all" | "leaving";

export const BOARD_SCOPES: Record<BoardScope, { label: string; hint: string; title: string; match: (item: CatalogItem, now: Date) => boolean }> = {
  new: { label: "Lo nuevo", hint: "Lo que entró con el último cambio de tienda.", title: "Lo nuevo", match: isNewItem },
  all: { label: "Tienda completa", hint: "Todo lo que se puede comprar hoy.", title: "Tienda completa", match: () => true },
  leaving: { label: "Lo que se va", hint: "Lo que sale de la tienda en las próximas 24 horas.", title: "Se va de la tienda", match: leavesWithinDay },
};

export const BOARD_COLUMNS = 6;
export const BOARD_ROWS = 4;
const OTHERS = "Más de la tienda";

/** Un tramo de una sección dentro de un renglón. */
export type BoardGroup = Readonly<{ title: string; items: readonly CatalogItem[] }>;
export type BoardPage = readonly (readonly BoardGroup[])[];

export function boardItems(scope: BoardScope, items: readonly CatalogItem[], now: Date): CatalogItem[] {
  return items.filter((item) => isPublishable(item, now) && getCatalogCategory(item) !== "Música" && BOARD_SCOPES[scope].match(item, now));
}

/**
 * Las secciones van en el orden de la tienda y comparten renglón cuando caben,
 * para que una sección de un solo objeto no deje un renglón casi vacío.
 */
export function boardPages(scope: BoardScope, items: readonly CatalogItem[], now: Date): BoardPage[] {
  const ordered = boardItems(scope, items, now).toSorted((left, right) =>
    (left.shopLayoutIndex ?? 999) - (right.shopLayoutIndex ?? 999) || (right.shopLayoutRank ?? 0) - (left.shopLayoutRank ?? 0));
  const sections = new Map<string, CatalogItem[]>();
  for (const item of ordered) {
    const title = item.collaboration?.trim() || OTHERS;
    sections.set(title, [...(sections.get(title) ?? []), item]);
  }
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
