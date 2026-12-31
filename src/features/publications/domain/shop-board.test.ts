import { describe, expect, it } from "vitest";
import type { CatalogItem } from "@/features/catalog/domain/catalog-item";
import { BOARD_COLUMNS, BOARD_PAGE_SIZE, BOARD_ROWS, boardItems, boardPages, type BoardScope } from "./shop-board";

const now = new Date("2026-12-29T20:00:00Z");
const at = (hours: number) => new Date(now.getTime() + hours * 3_600_000).toISOString();
const item = (mainId: string, over: Partial<CatalogItem> = {}): CatalogItem => ({
  mainId, offerId: "o", name: mainId, description: "", imageUrl: "https://fortnite-api.com/a.png", type: "Atuendo", rarity: "Raro",
  regularPriceVbucks: 800, finalPriceVbucks: 800, priceMxn: 64, giftable: true, availableUntil: at(72), featured: false, shopInDate: at(-48), collaboration: "Marvel", ...over,
});

const posters = (scope: BoardScope, list: readonly CatalogItem[]) => boardPages(scope, list, now).flatMap((page) => page.layout === "poster" ? [page.poster] : []);

describe("tienda en imágenes", () => {
  const items = [item("nuevo", { shopInDate: at(-2) }), item("sale", { availableUntil: at(5) }), item("pista", { type: "Pista de improvisación" }), item("sin-precio", { priceMxn: null })];

  it("separa lo nuevo, lo que se va y la tienda completa, sin música", () => {
    const ids = (scope: "new" | "all" | "leaving") => boardItems(scope, items, now).map((entry) => entry.mainId);
    expect(ids("new")).toEqual(["nuevo"]);
    expect(ids("leaving")).toEqual(["sale"]);
    expect(ids("all")).toEqual(["nuevo", "sale"]);
  });

  it("nunca pone un lote en grande y omite la tienda de papeles", () => {
    const fresh = { shopInDate: at(-2) };
    const list = [
      item("pico", { ...fresh, type: "Pico", priceMxn: 500 }),
      item("lote", { ...fresh, type: "Lote" }),
      item("gesto", { ...fresh, type: "Gesto" }),
      item("papel", { ...fresh, collaboration: "Tienda de papeles" }),
    ];
    expect(posters("new", list).map((page) => page.hero?.mainId)).toEqual(["gesto"]);
    expect(posters("new", [item("solo-lote", { ...fresh, type: "Lote" })]).map((page) => page.hero)).toEqual([null]);
    expect(boardItems("all", list, now).map((entry) => entry.mainId)).not.toContain("papel");
  });

  it("reparte todos los objetos una sola vez, sin pasarse del tamaño de la página", () => {
    const many = Array.from({ length: 80 }, (_, index) => item(`i${index}`, { collaboration: `Sección ${index % 7}` }));
    const fresh = many.map((entry) => ({ ...entry, shopInDate: at(-2) }));
    const pages = posters("new", fresh);
    for (const page of pages) expect(page.items.length).toBeLessThan(BOARD_PAGE_SIZE);
    expect(pages.flatMap((page) => [...(page.hero ? [page.hero] : []), ...page.items]).map((entry) => entry.mainId).sort()).toEqual(many.map((entry) => entry.mainId).sort());
    const grid = boardPages("all", many, now).flatMap((page) => page.layout === "grid" ? [page.rows] : []);
    for (const rows of grid) {
      expect(rows.length).toBeLessThanOrEqual(BOARD_ROWS);
      for (const row of rows) expect(row.flatMap((group) => group.items).length).toBeLessThanOrEqual(BOARD_COLUMNS);
    }
    expect(grid.flat(2).flatMap((group) => group.items).map((entry) => entry.mainId).sort()).toEqual(many.map((entry) => entry.mainId).sort());
    expect(boardPages("new", [], now)).toEqual([]);
  });

  it("abre con el lote, parte en pósteres parejos y junta las secciones chicas", () => {
    const list = [
      ...Array.from({ length: 9 }, (_, index) => item(`m${index}`, { type: "Pico" })),
      item("lote", { type: "Lote" }),
      item("suelto", { collaboration: "DC" }),
    ];
    const pages = posters("new", list.map((entry) => ({ ...entry, shopInDate: at(-2) })));
    expect(pages.map((page) => [page.title, page.part, page.parts, page.items.length])).toEqual([["Marvel", 1, 2, 4], ["Marvel", 2, 2, 4], ["Más de la tienda", 1, 1, 0]]);
    expect(pages[0].items[0].mainId).toBe("lote");
    for (const page of pages) expect(page.items).not.toContain(page.hero);
  });
});
