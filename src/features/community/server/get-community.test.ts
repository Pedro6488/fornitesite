// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ database: null as unknown, cacheOptions: [] as unknown[] }));
vi.mock("@/shared/infrastructure/supabase/admin", () => ({ getSupabaseAdmin: () => mocks.database }));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  unstable_cache: (fn: unknown, ...options: unknown[]) => { mocks.cacheOptions.push(options); return fn; },
}));

import { getPublicDeliveryReferences } from "./get-community";

function setup() {
  const rows = [
    { comment: "Llegó", image_storage_path: null, created_at: "2026-12-01T00:00:00Z", delivery_feedback_images: [{ storage_path: "b.webp", sort_order: 2 }, { storage_path: "a.webp", sort_order: 1 }], orders: { status: "delivered", epic_display_name: "Ana", order_items: [{ item_name: "Skin", quantity: 1 }] } },
    { comment: null, image_storage_path: "old.jpg", created_at: "2026-11-30T00:00:00Z", delivery_feedback_images: [], orders: [{ status: "delivered", epic_display_name: "Beto", order_items: [] }] },
  ];
  const limit = vi.fn(async () => ({ data: rows, error: null }));
  const createSignedUrls = vi.fn(async (paths: string[]) => ({ data: paths.filter((path) => path !== "b.webp").map((path) => ({ path, signedUrl: `https://cdn/${path}?token=t`, error: null })), error: null }));
  mocks.database = {
    from: () => ({ select: () => ({ eq: () => ({ order: () => ({ limit }) }) }) }),
    storage: { from: () => ({ createSignedUrls }) },
  };
  return { limit, createSignedUrls };
}

describe("referencias públicas", () => {
  beforeEach(() => vi.clearAllMocks());

  it("pide todos los enlaces en una sola llamada, válidos más tiempo que la caché", async () => {
    const { createSignedUrls } = setup();
    const references = await getPublicDeliveryReferences(12);
    expect(createSignedUrls).toHaveBeenCalledTimes(1);
    expect(createSignedUrls).toHaveBeenCalledWith(["a.webp", "b.webp", "old.jpg"], 7 * 24 * 60 * 60);
    expect(references).toEqual([
      { recipientName: "Ana", comment: "Llegó", createdAt: "2026-12-01T00:00:00Z", imageUrls: ["https://cdn/a.webp?token=t"], items: [{ item_name: "Skin", quantity: 1 }] },
      { recipientName: "Beto", comment: null, createdAt: "2026-11-30T00:00:00Z", imageUrls: ["https://cdn/old.jpg?token=t"], items: [] },
    ]);
  });

  it("guarda la lista en caché 30 min con una etiqueta para renovarla al publicar", () => {
    expect(mocks.cacheOptions).toContainEqual([["public-delivery-references"], { revalidate: 1800, tags: ["public-delivery-references"] }]);
  });

  it("acota el límite entre 1 y 100", async () => {
    const { limit } = setup();
    await getPublicDeliveryReferences(500);
    await getPublicDeliveryReferences(0);
    expect(limit.mock.calls).toEqual([[100], [1]]);
  });
});
