import { describe, expect, it } from "vitest";
import type { CatalogItem } from "@/features/catalog/domain/catalog-item";
import { BOARD_COLUMNS, BOARD_ROWS, boardItems, boardPages } from "./shop-board";

const now = new Date("2026-12-29T20:00:00Z");
const at = (hours: number) => new Date(now.getTime() + hours * 3_600_000).toISOString();
const item = (mainId: string, over: Partial<CatalogItem> = {}): CatalogItem => ({
  mainId, offerId: "o", name: mainId, description: "", imageUrl: "https://fortnite-api.com/a.png", type: "Atuendo", rarity: "Raro",
  regularPriceVbucks: 800, finalPriceVbucks: 800, priceMxn: 64, giftable: true, availableUntil: at(72), featured: false, shopInDate: at(-48), collaboration: "Marvel", ...over,
});

describe("tienda en imágenes", () => {
  const items = [item("nuevo", { shopInDate: at(-2) }), item("sale", { availableUntil: at(5) }), item("pista", { type: "Pista de improvisación" }), item("sin-precio", { priceMxn: null })];

  it("separa lo nuevo, lo que se va y la tienda completa, sin música", () => {
    const ids = (scope: "new" | "all" | "leaving") => boardItems(scope, items, now).map((entry) => entry.mainId);
    expect(ids("new")).toEqual(["nuevo"]);
    expect(ids("leaving")).toEqual(["sale"]);
    expect(ids("all")).toEqual(["nuevo", "sale"]);
  });

  it("reparte todos los objetos una sola vez, sin pasarse del tamaño de la página", () => {
    const many = Array.from({ length: 80 }, (_, index) => item(`i${index}`, { collaboration: `Sección ${index % 7}` }));
    const pages = boardPages("all", many, now);
    for (const page of pages) {
      expect(page.length).toBeLessThanOrEqual(BOARD_ROWS);
      for (const row of page) expect(row.flatMap((group) => group.items).length).toBeLessThanOrEqual(BOARD_COLUMNS);
    }
    expect(pages.flat(2).flatMap((group) => group.items).map((entry) => entry.mainId).sort()).toEqual(many.map((entry) => entry.mainId).sort());
    expect(boardPages("new", [], now)).toEqual([]);
  });
});
