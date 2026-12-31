import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CatalogItem } from "@/features/catalog/domain/catalog-item";
import { ShopBoard } from "./shop-board";

vi.mock("@/features/admin/components/use-admin-request", () => ({ useAdminFetch: () => async () => new Response("png") }));

const now = new Date("2026-12-29T20:00:00Z");
const items: CatalogItem[] = Array.from({ length: 30 }, (_, index) => ({
  mainId: `i${index}`, offerId: "o", name: `i${index}`, description: "", imageUrl: "https://fortnite-api.com/a.png", type: "Atuendo", rarity: "Raro",
  regularPriceVbucks: 800, finalPriceVbucks: 800, priceMxn: 64, giftable: true, availableUntil: "2027-01-05T00:00:00Z", featured: false, shopInDate: "2026-12-29T00:00:00Z", collaboration: "Marvel",
}));

describe("tienda en imágenes", () => {
  it("no libera las imágenes ya creadas mientras crea las demás", async () => {
    let made = 0;
    URL.createObjectURL = vi.fn(() => `blob:${made += 1}`);
    URL.revokeObjectURL = vi.fn();
    const view = render(<ShopBoard items={items} now={now} />);
    fireEvent.click(screen.getByRole("button", { name: "Crear imágenes" }));
    await waitFor(() => expect(screen.getByRole("button", { name: /Descargar todas \(4\)/ })).toBeTruthy());
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    view.unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(4);
  });
});
