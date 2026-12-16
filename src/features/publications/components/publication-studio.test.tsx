import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { PublicationStudio } from "./publication-studio";

const admin = vi.hoisted(() => ({ data: null as unknown, facebook: null as unknown, fetch: vi.fn(), reload: vi.fn() }));
vi.mock("@/features/admin/components/use-admin-request", () => ({
  useAdminData: (url: string) => ({ data: url.endsWith("/facebook") ? admin.facebook : admin.data, error: null, loading: false, reload: admin.reload }),
  useAdminFetch: () => admin.fetch,
}));
vi.mock("@/features/admin/components/admin-shell", () => ({ AdminPageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));

const later = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const item = (name: string, over = {}) => ({ mainId: name, offerId: "o", name, description: "", imageUrl: "https://fortnite-api.com/a.png", type: "Atuendo", rarity: "Raro", regularPriceVbucks: 800, finalPriceVbucks: 800, priceMxn: 64, giftable: true, availableUntil: later(72), featured: false, shopInDate: later(-2), ...over });
const pick = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));

describe("Publicaciones del admin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    admin.facebook = { page: null, problem: null };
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
    expect(JSON.parse(admin.fetch.mock.calls[0][1].body)).toEqual({ design: "shop", style: "mosaic", itemIds: ["Birdie", "Llamarada"] });

    // Al cambiar la selección, la imagen anterior ya no corresponde.
    pick(/^Quitar Birdie/);
    expect(screen.queryByRole("link", { name: "Descargar imagen" })).not.toBeInTheDocument();
  });

  describe("compartir desde el celular", () => {
    const share = vi.fn(), writeText = vi.fn();
    const phone = (coarse: boolean) => {
      vi.stubGlobal("matchMedia", () => ({ matches: coarse }));
      Object.assign(navigator, { share, canShare: () => true });
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    };
    const createImage = async () => {
      render(<PublicationStudio />);
      pick(/^Birdie/); pick(/^Crear imagen/);
      await screen.findByRole("link", { name: "Descargar imagen" });
    };
    beforeEach(() => { share.mockResolvedValue(undefined); writeText.mockResolvedValue(undefined); });
    afterEach(() => {
      vi.unstubAllGlobals();
      for (const name of ["share", "canShare", "clipboard"]) Reflect.deleteProperty(navigator, name);
    });

    it("copia el texto con hashtags y comparte la imagen", async () => {
      phone(true);
      await createImage();
      pick(/^Compartir/);
      await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
      expect(writeText).toHaveBeenCalledWith(expect.stringContaining("#SigfriedLootBox"));
      const [file] = share.mock.calls[0][0].files;
      expect(file).toMatchObject({ type: "image/png", name: expect.stringMatching(/^sigfriedlootbox-.+\.png$/) });
    });

    it("cerrar el menú no es un error, pero una falla sí se avisa", async () => {
      phone(true);
      share.mockRejectedValueOnce(new DOMException("", "AbortError"));
      await createImage();
      pick(/^Compartir/);
      await screen.findByText(/Texto copiado/);
      await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      share.mockRejectedValueOnce(new DOMException("", "NotAllowedError"));
      pick(/^Compartir/);
      expect(await screen.findByRole("alert")).toHaveTextContent("Descarga la imagen");
    });

    it("en computadora solo ofrece descargar", async () => {
      phone(false);
      await createImage();
      expect(screen.queryByRole("button", { name: "Compartir" })).not.toBeInTheDocument();
    });
  });

  describe("publicar en Facebook", () => {
    const createImage = async () => {
      render(<PublicationStudio />);
      pick(/^Birdie/); pick(/^Crear imagen/);
      await screen.findByRole("link", { name: "Descargar imagen" });
    };

    it("sin página conectada no ofrece el botón", async () => {
      await createImage();
      expect(screen.queryByRole("button", { name: /Facebook/ })).not.toBeInTheDocument();
    });

    it("pide confirmar, publica una sola vez con el texto editado y enlaza la publicación", async () => {
      admin.facebook = { page: "Sigfried", problem: null };
      await createImage();
      fireEvent.change(screen.getByRole("textbox", { name: /Texto de la publicación/ }), { target: { value: "Mi texto" } });
      pick(/^Publicar en Facebook/);
      expect(screen.getByRole("group", { name: "Confirmar publicación" })).toHaveTextContent("Sigfried");
      expect(admin.fetch).toHaveBeenCalledTimes(1);
      admin.fetch.mockResolvedValue({ json: async () => ({ url: "https://www.facebook.com/1_2" }) });
      pick(/^Sí, publicar/);
      expect(await screen.findByRole("link", { name: "Ver en Facebook" })).toHaveAttribute("href", "https://www.facebook.com/1_2");
      expect(JSON.parse(admin.fetch.mock.calls[1][1].body)).toEqual({ design: "shop", style: "mosaic", itemIds: ["Birdie"], text: "Mi texto" });
      expect(screen.queryByRole("button", { name: /Facebook/ })).not.toBeInTheDocument();
    });

    it("si se pierde la conexión pide revisar la página", async () => {
      admin.facebook = { page: "Sigfried", problem: null };
      await createImage();
      admin.fetch.mockRejectedValue(new TypeError("Failed to fetch"));
      pick(/^Publicar en Facebook/); pick(/^Sí, publicar/);
      expect(await screen.findByRole("alert")).toHaveTextContent("Revisa tu página");
    });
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

  it("«Más reciente» ordena por entrada y «Elegir por mí» toma solo lo nuevo", () => {
    admin.data = { data: [item("Antiguo", { shopInDate: later(-100) }), item("Recién llegado"), item("De antier", { shopInDate: later(-50) })] };
    render(<PublicationStudio />);
    pick(/^Más reciente/);
    const names = screen.getAllByRole("button", { name: /Atuendo/ }).map((button) => button.querySelector("strong")?.textContent);
    expect(names).toEqual(["Recién llegado", "De antier", "Antiguo"]);
    expect(screen.getAllByText(/^Entró/)).toHaveLength(3);
    pick(/^Elegir por mí/);
    expect(screen.getByRole("button", { name: /^Recién llegado/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /^Antiguo/ })).toHaveAttribute("aria-pressed", "false");
  });

  it("«Destacado» lleva un solo objeto y «Elegir por mí» toma un lote con ahorro", () => {
    render(<PublicationStudio />);
    pick(/^Destacado/); pick(/^Elegir por mí/);
    expect(screen.getByRole("button", { name: /^Lote Bob/ })).toHaveAttribute("aria-pressed", "true");
    pick(/^Birdie/);
    expect(screen.getByRole("button", { name: /^Lote Bob/ })).toHaveAttribute("aria-pressed", "false");
  });

  it("al cambiar de estilo pide otra imagen y conserva el texto editado", async () => {
    render(<PublicationStudio />);
    pick(/^Birdie/); pick(/^Crear imagen/);
    await screen.findByRole("link", { name: "Descargar imagen" });
    fireEvent.change(screen.getByRole("textbox", { name: /Texto de la publicación/ }), { target: { value: "Mi texto" } });
    pick(/^Stickers/);
    expect(screen.queryByRole("link", { name: "Descargar imagen" })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /Texto de la publicación/ })).toHaveValue("Mi texto");
    pick(/^Crear imagen/);
    await waitFor(() => expect(admin.fetch).toHaveBeenCalledTimes(2));
    expect(JSON.parse(admin.fetch.mock.calls[1][1].body).style).toBe("stickers");
  });

  it("muestra el motivo si la imagen no se pudo crear", async () => {
    admin.fetch.mockRejectedValue(new Error("Alguno de los objetos ya salió de la tienda."));
    render(<PublicationStudio />);
    pick(/^Birdie/); pick(/^Crear imagen/);
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("ya salió de la tienda"));
  });
});
