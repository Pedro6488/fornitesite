// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({ database: null as unknown, order: { id: "order-1", status: "delivered" } as { id: string; status: string } | null, revalidateTag: vi.fn() }));
vi.mock("@/shared/infrastructure/supabase/admin", () => ({ getSupabaseAdmin: () => mocks.database }));
vi.mock("@/shared/server/commerce-rate-limit", () => ({ consumeCommerceRateLimit: async () => true }));
vi.mock("@/features/orders/infrastructure/supabase-order-repository", () => ({
  SupabaseOrderRepository: class { findByPublicToken = async () => mocks.order; },
}));
vi.mock("next/cache", () => ({ revalidateTag: mocks.revalidateTag, unstable_cache: (fn: unknown) => fn }));

function setup() {
  const upload = vi.fn().mockResolvedValue({ error: null });
  const remove = vi.fn().mockResolvedValue({ error: null });
  const imageRows = vi.fn().mockResolvedValue({ error: null });
  const from = vi.fn((table: string) => table === "delivery_feedback_images"
    ? { insert: imageRows }
    : {
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
      insert: () => ({ select: () => ({ single: async () => ({ data: { id: "feedback-1" }, error: null }) }) }),
    });
  mocks.database = { from, storage: { from: () => ({ upload, remove }) } };
  return { upload, remove, imageRows };
}

function send(files: File[]) {
  const form = new FormData();
  form.set("access", "token");
  for (const file of files) form.append("images", file);
  return POST(new Request("http://localhost/api/orders/order-1/delivery-feedback", { method: "POST", body: form }), { params: Promise.resolve({ orderId: "order-1" }) });
}

describe("referencia de entrega del cliente", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.order = { id: "order-1", status: "delivered" }; });

  it("guarda la foto reducida a WebP de 1280 px con caché larga y renueva la lista pública", async () => {
    const { upload, imageRows } = setup();
    const photo = await sharp({ create: { width: 3000, height: 4000, channels: 3, background: "blue" } }).png().toBuffer();
    const response = await send([new File([new Uint8Array(photo)], "foto.png", { type: "image/png" })]);
    expect(response.status).toBe(200);
    const [path, bytes, options] = upload.mock.calls[0];
    expect(path).toMatch(/^delivery-feedback\/order-1\/[0-9a-f-]+\.webp$/);
    expect(await sharp(bytes).metadata()).toMatchObject({ format: "webp", width: 960, height: 1280 });
    expect(options).toMatchObject({ contentType: "image/webp", cacheControl: "31536000" });
    expect(imageRows).toHaveBeenCalledWith([expect.objectContaining({ mime_type: "image/webp", size_bytes: bytes.length, storage_path: path })]);
    expect(mocks.revalidateTag).toHaveBeenCalledWith("public-delivery-references", "max");
  });

  it("rechaza un archivo que dice ser imagen pero no lo es, sin subir nada", async () => {
    const { upload } = setup();
    const response = await send([new File([new Uint8Array([0xff, 0xd8, 0xff, 0, 1, 2])], "rota.jpg", { type: "image/jpeg" })]);
    expect(response.status).toBe(400);
    expect(upload).not.toHaveBeenCalled();
    expect(mocks.revalidateTag).not.toHaveBeenCalled();
  });
});
