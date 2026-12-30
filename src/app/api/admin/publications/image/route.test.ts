// @vitest-environment node
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const auth = vi.hoisted(() => ({ authorizeStaff: vi.fn() }));
vi.mock("@/shared/server/authorize-staff", () => auth);
const catalog = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock("@/features/catalog/server/get-catalog", () => ({ getCatalogService: async () => catalog }));

const realFetch = globalThis.fetch;
const item = (mainId: string, over = {}) => ({
  mainId, offerId: "o", name: `Objeto ${mainId}`, description: "", imageUrl: `https://fortnite-api.com/${mainId}.png`, type: "Atuendo", rarity: "Raro",
  regularPriceVbucks: 1500, finalPriceVbucks: 1500, priceMxn: 120, giftable: true, availableUntil: new Date(Date.now() + 86_400_000).toISOString(), featured: false, shopInDate: null, ...over,
});
const post = (body: unknown) => POST(new Request("http://localhost/api/admin/publications/image", { method: "POST", body: JSON.stringify(body) }));

describe("imagen para redes", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    auth.authorizeStaff.mockResolvedValue({ role: "admin" });
    catalog.list.mockResolvedValue([item("a"), item("b"), item("c", { priceMxn: null }), item("d", { imageUrl: "https://example.com/d.png" }), item("e", { name: "Ñandú de la montaña (EE. UU.)" }), item("f", { type: "Lote", regularPriceVbucks: 3000 })]);
    const figure = await sharp({ create: { width: 60, height: 120, channels: 4, background: "#e33" } }).extend({ top: 20, bottom: 20, left: 70, right: 70, background: "#0000" }).png().toBuffer();
    // La librería que dibuja también usa fetch para cargar sus propios archivos.
    vi.stubGlobal("fetch", vi.fn(async (url: string | URL, init?: RequestInit) => new URL(url).hostname === "fortnite-api.com" ? new Response(new Uint8Array(figure)) : realFetch(url, init)));
  });

  it("solo responde al administrador", async () => {
    auth.authorizeStaff.mockResolvedValue(null);
    expect((await post({ design: "shop", itemIds: ["a"] })).status).toBe(401);
    expect(catalog.list).not.toHaveBeenCalled();
  });

  it("rechaza diseños desconocidos, objetos que ya no están y objetos sin precio", async () => {
    expect((await post({ design: "otro", itemIds: ["a"] })).status).toBe(400);
    expect((await post({ design: "shop", style: "otro", itemIds: ["a"] })).status).toBe(400);
    expect((await post({ design: "shop", itemIds: [] })).status).toBe(400);
    expect((await post({ design: "shop", itemIds: ["a", "z"] })).status).toBe(409);
    expect((await post({ design: "shop", itemIds: ["c"] })).status).toBe(409);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("no descarga imágenes de sitios ajenos al catálogo", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect((await post({ design: "shop", itemIds: ["d"] })).status).toBe(502);
    expect(fetch).not.toHaveBeenCalled();
  });

  const styles = ["mosaic", "stage", "stickers", "classic"];
  it.each(styles.flatMap((style) => [["shop", style, ["a", "b", "e", "f"]], ["leaving", style, ["a"]], ["featured", style, ["b"]]] as const))("dibuja %s en estilo %s en 1080 × 1350", async (design, style, itemIds) => {
    const response = await post({ design, style, itemIds });
    expect(response.status).toBe(200);
    expect(await sharp(Buffer.from(await response.arrayBuffer())).metadata()).toMatchObject({ format: "png", width: 1080, height: 1350 });
  }, 30_000);

  it("dibuja la oferta con el título de la tienda y la rechaza sin él", async () => {
    expect((await post({ design: "offer", itemIds: ["a"] })).status).toBe(409);
    const response = await post({ design: "offer", offer: { title: "Oferta del día", promo: "¡Calzado en promoción!", until: "Hasta el 31 de diciembre" }, itemIds: ["a", "b", "e", "f"] });
    expect(response.status).toBe(200);
    expect(await sharp(Buffer.from(await response.arrayBuffer())).metadata()).toMatchObject({ format: "png", width: 1080, height: 1350 });
  }, 30_000);
});
