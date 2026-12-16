import { describe, expect, it } from "vitest";
import type { CatalogItem } from "@/features/catalog/domain/catalog-item";
import { departureOf, enteredLabel, newestFirst, publicationHashtags, publicationProblem, publicationText, shopHeadline, suggestItems } from "./publication";

/** 15 de diciembre, 8:00 p. m. en México: la tienda cambió a las 6:00 p. m. */
const now = new Date("2026-12-16T02:00:00Z");
function item(name: string, over: Partial<CatalogItem> = {}): CatalogItem {
  return { mainId: name, offerId: `offer-${name}`, name, description: "", imageUrl: "https://fortnite-api.com/a.png", type: "Atuendo", rarity: "Raro", regularPriceVbucks: 1500, finalPriceVbucks: 1500, priceMxn: 120, giftable: true, availableUntil: "2026-12-19T23:59:59.999Z", featured: false, shopInDate: "2026-12-16T00:00:00Z", ...over };
}

describe("publicaciones", () => {
  it("dice la hora y el día de salida en México", () => {
    expect(departureOf(item("A", { availableUntil: "2026-12-16T23:59:59.999Z" }), now)).toEqual({ day: "mañana", date: "16 de diciembre", time: "6:00 p. m." });
    expect(departureOf(item("A", { availableUntil: "2026-12-16T23:59:59.999Z" }), new Date("2026-12-16T15:00:00Z"))?.day).toBe("hoy");
    expect(departureOf(item("A"), now)).toMatchObject({ day: null, date: "19 de diciembre" });
    expect(departureOf(item("A", { availableUntil: null }), now)).toBeNull();
  });

  it("solo acepta lo que se puede comprar y cabe en el diseño", () => {
    expect(publicationProblem("shop", [], now)).toMatch(/al menos un objeto/);
    expect(publicationProblem("featured", [item("A"), item("B")], now)).toMatch(/un solo objeto/);
    expect(publicationProblem("shop", Array.from({ length: 7 }, (_, index) => item(`I${index}`)), now)).toMatch(/máximo 6/);
    expect(publicationProblem("shop", [item("A", { priceMxn: null })], now)).toMatch(/ya no se puede comprar/);
    expect(publicationProblem("shop", [item("A", { availableUntil: "2026-12-16T01:00:00Z" })], now)).toMatch(/ya no se puede comprar/);
    expect(publicationProblem("shop", [item("A"), item("B")], now)).toBeNull();
  });

  it("«Última oportunidad» no mezcla objetos que se van en fechas distintas", () => {
    expect(publicationProblem("leaving", [item("A"), item("B", { availableUntil: "2026-12-17T23:59:59.999Z" })], now)).toMatch(/fechas distintas/);
    expect(publicationProblem("leaving", [item("A", { availableUntil: null })], now)).toMatch(/no tiene fecha/);
    expect(publicationProblem("leaving", [item("A"), item("B")], now)).toBeNull();
  });

  it("no llama nuevo a lo que ya estaba en la tienda", () => {
    expect(shopHeadline([item("A")], now)).toBe("Nuevo");
    expect(shopHeadline([item("A"), item("B", { shopInDate: "2026-12-10T00:00:00Z" })], now)).toBe("Hoy");
  });

  it("escribe el texto con los precios de la tienda", () => {
    expect(publicationText("shop", [item("White Widow (a pluma y tinta)"), item("Birdie", { priceMxn: 64 })], now)).toContain("White Widow: $120\nBirdie: $64");
    expect(publicationText("leaving", [item("A", { availableUntil: "2026-12-16T23:59:59.999Z" })], now)).toContain("Se va MAÑANA a las 6:00 p. m. (hora de México)");
    const bundle = item("Lote BLEACH", { type: "Lote", regularPriceVbucks: 7100, finalPriceVbucks: 4000, priceMxn: 300 });
    expect(publicationText("featured", [bundle], now)).toContain("4,000 pavos en lugar de 7,100 por separado.");
    expect(publicationText("featured", [item("A")], now)).not.toContain("en lugar de");
  });

  it("agrega los hashtags de la tienda y de las colaboraciones elegidas", () => {
    const own = ["#Fortnite", "#FortniteMexico", "#TiendaFortnite", "#Pavos", "#SigfriedLootBox"];
    expect(publicationText("shop", [item("Rafael", { collaboration: "Tortugas Ninja" })], now).endsWith(`\n\n${own.join(" ")} #TortugasNinja`)).toBe(true);
    expect(publicationHashtags(["Marvel", "Kung Fu Panda", "99 Nights in the Forest ", "Kung Fu Panda"].map((collaboration, index) => item(`${index}`, { collaboration })))).toEqual([...own, "#KungFuPanda", "#Marvel"]);
    expect(publicationHashtags([item("A", { collaboration: "Diviértete" }), item("B", { collaboration: "Lote Casillero de Dakotaz" }), item("C", { collaboration: "2026" }), item("D")])).toEqual(own);
    expect(publicationText("shop", [], now)).toBe("");
  });

  it("sugiere atuendos sin repetir nombre, y un lote con ahorro para destacar", () => {
    const catalog = [item("A", { finalPriceVbucks: 800 }), item("A (estilo LEGO)"), item("Pico", { type: "Pico" }), item("Viejo", { shopInDate: "2026-12-01T00:00:00Z" }), item("L1", { type: "Lote", regularPriceVbucks: 3000, finalPriceVbucks: 2000 }), item("L2", { type: "Lote", regularPriceVbucks: 7800, finalPriceVbucks: 3000 })];
    const shop = suggestItems("shop", catalog, now);
    expect(shop.map((entry) => entry.name.slice(0, 1)).sort()).toEqual(["A", "V"]);
    expect(suggestItems("featured", catalog, now)[0].type).toBe("Lote");
    expect(suggestItems("leaving", catalog, now)).toEqual([]);
  });

  it("ordena por lo último que entró y dice qué día fue en México", () => {
    const catalog = [item("Viejo", { shopInDate: "2026-12-12T00:00:00Z" }), item("Sin fecha", { shopInDate: null }), item("Hoy"), item("Ayer", { shopInDate: "2026-12-15T00:00:00Z" })];
    expect(newestFirst(catalog).map((entry) => [entry.name, enteredLabel(entry, now)])).toEqual([["Hoy", "Entró hoy"], ["Ayer", "Entró ayer"], ["Viejo", "Entró el 11 de diciembre"], ["Sin fecha", null]]);
  });

  it("cada sugerencia trae objetos distintos mientras alcancen", () => {
    const catalog = Array.from({ length: 12 }, (_, index) => item(`Atuendo ${index}`));
    const first = suggestItems("shop", catalog, now).map((entry) => entry.mainId);
    const second = suggestItems("shop", catalog, now, first).map((entry) => entry.mainId);
    expect(new Set([...first, ...second]).size).toBe(12);
    // Si no alcanzan, completa con los de antes.
    expect(suggestItems("shop", catalog.slice(0, 8), now, catalog.slice(0, 6).map((entry) => entry.mainId))).toHaveLength(6);
    const picks = (value: number) => suggestItems("shop", catalog, now, [], () => value).map((entry) => entry.mainId);
    expect(picks(0)).not.toEqual(picks(0.99));
  });
});
