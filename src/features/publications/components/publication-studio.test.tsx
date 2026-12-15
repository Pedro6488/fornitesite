import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PublicationStudio } from "./publication-studio";

const admin = vi.hoisted(() => ({ data: null as unknown, fetch: vi.fn(), reload: vi.fn() }));
vi.mock("@/features/admin/components/use-admin-request", () => ({
  useAdminData: () => ({ data: admin.data, error: null, loading: false, reload: admin.reload }),
  useAdminFetch: () => admin.fetch,
}));
vi.mock("@/features/admin/components/admin-shell", () => ({ AdminPageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));

const later = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const item = (name: string, over = {}) => ({ mainId: name, offerId: "o", name, description: "", imageUrl: "https://fortnite-api.com/a.png", type: "Atuendo", rarity: "Raro", regularPriceVbucks: 800, finalPriceVbucks: 800, priceMxn: 64, giftable: true, availableUntil: later(72), featured: false, shopInDate: later(-2), ...over });
const pick = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));

describe("Publicaciones del admin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    admin.data = { data: [item("Birdie"), item("Llamarada"), item("Agotado", { priceMxn: null }), item("Lote Bob", { type: "Lote", regularPriceVbucks: 7800, finalPriceVbucks: 3000, priceMxn: 225, availableUntil: later(5) })] };
    admin.fetch.mockResolvedValue({ blob: async () => new Blob(["png"]) });
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:imagen"), revokeObjectURL: vi.fn() }));
  });

  it("crea la imagen con los objetos elegidos y ofrece descargarla", async () => {
    render(<PublicationStudio />);
    expect(screen.queryByText("Agotado")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Crear imagen" })).toBeDisabled();
    pick(/^Birdie/); pick(/^Llamarada/);
    expect(screen.getByRole("textbox", { name: /Texto de la publicación/ })).toHaveTextContent(/Birdie: \$64/);
    pick(/^Crear imagen/);
    expect(await screen.findByRole("link", { name: "Descargar imagen" })).toHaveAttribute("href", "blob:imagen");
    expect(JSON.parse(admin.fetch.mock.calls[0][1].body)).toEqual({ design: "shop", itemIds: ["Birdie", "Llamarada"] });

    // Al cambiar la selección, la imagen anterior ya no corresponde.
    pick(/^Quitar Birdie/);
    expect(screen.queryByRole("link", { name: "Descargar imagen" })).not.toBeInTheDocument();
  });

  it("busca sin acentos y filtra los que se van", () => {
    render(<PublicationStudio />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "BIRDÍE" } });
    expect(screen.queryByRole("button", { name: /^Llamarada/ })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
    pick(/^Se va pronto/);
    expect(screen.getByRole("button", { name: /^Lote Bob/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Birdie/ })).not.toBeInTheDocument();
  });

  it("«Destacado» lleva un solo objeto y «Elegir por mí» toma el lote con más ahorro", () => {
    render(<PublicationStudio />);
    pick(/^Destacado/); pick(/^Elegir por mí/);
    expect(screen.getByRole("button", { name: /^Lote Bob/ })).toHaveAttribute("aria-pressed", "true");
    pick(/^Birdie/);
    expect(screen.getByRole("button", { name: /^Lote Bob/ })).toHaveAttribute("aria-pressed", "false");
  });

  it("muestra el motivo si la imagen no se pudo crear", async () => {
    admin.fetch.mockRejectedValue(new Error("Alguno de los objetos ya salió de la tienda."));
    render(<PublicationStudio />);
    pick(/^Birdie/); pick(/^Crear imagen/);
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("ya salió de la tienda"));
  });
});
