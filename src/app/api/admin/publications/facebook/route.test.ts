// @vitest-environment node
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const auth = vi.hoisted(() => ({ authorizeStaff: vi.fn() }));
vi.mock("@/shared/server/authorize-staff", () => auth);
const prepare = vi.hoisted(() => ({ preparePublication: vi.fn() }));
vi.mock("@/features/publications/server/prepare-publication", async (original) => ({ ...await original<object>(), ...prepare }));

const url = "http://localhost/api/admin/publications/facebook";
const body = { design: "shop", style: "stage", itemIds: ["a"], text: "Hola #Fortnite" };
const post = (over = {}) => POST(new Request(url, { method: "POST", body: JSON.stringify({ ...body, ...over }) }));
const graph = vi.fn();
const reply = (value: unknown, status = 200) => Response.json(value, { status });
const failure = (code: number) => reply({ error: { code, message: "Malformed access token llave-secreta" } }, 400);

describe("publicar en Facebook", () => {
  beforeEach(async () => {
    vi.resetAllMocks();
    vi.stubEnv("FACEBOOK_PAGE_ID", "123");
    vi.stubEnv("FACEBOOK_PAGE_TOKEN", "llave-secreta");
    vi.stubGlobal("fetch", graph);
    auth.authorizeStaff.mockResolvedValue({ role: "admin" });
    const png = await sharp({ create: { width: 20, height: 25, channels: 4, background: "#e33" } }).png().toBuffer();
    prepare.preparePublication.mockResolvedValue({ image: new Uint8Array(png).buffer });
    graph.mockResolvedValueOnce(reply({ id: "123", name: "Sigfried" }));
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("solo responde al administrador", async () => {
    auth.authorizeStaff.mockResolvedValue(null);
    expect((await GET(new Request(url))).status).toBe(401);
    expect((await post()).status).toBe(401);
    expect(graph).not.toHaveBeenCalled();
  });

  it("sin configurar no llama a Facebook", async () => {
    vi.stubEnv("FACEBOOK_PAGE_TOKEN", "");
    expect(await (await GET(new Request(url))).json()).toEqual({ page: null, problem: null });
    expect((await post()).status).toBe(503);
    expect(graph).not.toHaveBeenCalled();
  });

  it("dice qué página está conectada", async () => {
    expect(await (await GET(new Request(url))).json()).toEqual({ page: "Sigfried", problem: null });
  });

  it("no publica si la llave es de otra cuenta", async () => {
    graph.mockReset().mockResolvedValue(reply({ id: "999", name: "Perfil personal" }));
    const response = await post();
    expect(response.status).toBe(502);
    expect((await response.json()).error).toContain("no corresponde");
    expect(graph).toHaveBeenCalledTimes(1);
  });

  it("publica la foto en JPEG con el texto y devuelve el enlace", async () => {
    graph.mockResolvedValueOnce(reply({ id: "1", post_id: "123_456" }));
    const response = await post();
    expect(await response.json()).toEqual({ url: "https://www.facebook.com/123_456" });
    const [target, init] = graph.mock.calls[1];
    expect(target).toMatch(/\/123\/photos$/);
    expect(init.headers.Authorization).toBe("Bearer llave-secreta");
    expect(init.body.get("caption")).toBe("Hola #Fortnite");
    expect(await sharp(Buffer.from(await init.body.get("source").arrayBuffer())).metadata()).toMatchObject({ format: "jpeg", width: 20 });
  });

  it("no publica sin texto ni con objetos que ya salieron", async () => {
    expect((await post({ text: "  " })).status).toBe(400);
    prepare.preparePublication.mockResolvedValue({ problem: "Ya salió de la tienda." });
    expect((await post()).status).toBe(409);
    expect(graph).toHaveBeenCalledTimes(1);
  });

  it("explica el rechazo sin registrar la llave", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    graph.mockResolvedValueOnce(failure(190));
    expect((await (await post()).json()).error).toContain("venció");
    expect(JSON.stringify(log.mock.calls)).not.toContain("llave-secreta");
  });

  it("si se corta la conexión pide revisar la página y no reintenta", async () => {
    graph.mockRejectedValueOnce(new Error("timeout"));
    expect((await (await post()).json()).error).toContain("Revisa tu página");
    expect(graph).toHaveBeenCalledTimes(2);
  });
});
