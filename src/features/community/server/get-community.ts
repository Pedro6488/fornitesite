import { revalidateTag, unstable_cache } from "next/cache";
import { rankCustomersByDeliveredOrders } from "@/features/admin/application/customer-ranking";
import { getRankingMonth } from "../application/ranking-month";
import { getSupabaseAdmin } from "@/shared/infrastructure/supabase/admin";

export async function getPublicCustomerRanking(now = new Date()) {
  const { start, end } = getRankingMonth(now);
  const database = getSupabaseAdmin();
  if (!database) return [];
  const { data, error } = await database
    .from("orders")
    .select("epic_account_id,epic_display_name,customer_email,amount_mxn_cents,delivered_at,created_at")
    .eq("status", "delivered")
    .gte("delivered_at", start)
    .lt("delivered_at", end)
    .order("delivered_at", { ascending: false })
    .limit(5000);
  if (error) throw error;
  return rankCustomersByDeliveredOrders(data ?? []).map(({ recipientName, deliveredOrders }) => ({ recipientName, deliveredOrders }));
}

const PUBLIC_REFERENCES_TAG = "public-delivery-references";
/**
 * Antes cada visita pedía enlaces firmados nuevos: el navegador y el CDN nunca reutilizaban
 * una foto y la volvían a bajar entera (era el 84 % del egress de Supabase).
 */
const PUBLIC_REFERENCES_REVALIDATE_SECONDS = 30 * 60;
/** Más que la caché, para que una lista servida mientras se renueva no traiga enlaces vencidos. */
const PUBLIC_REFERENCE_URL_SECONDS = 7 * 24 * 60 * 60;
export const PUBLIC_REFERENCES_LIMIT = 100;

export type PublicDeliveryReference = {
  recipientName: string;
  comment: string | null;
  createdAt: string;
  imageUrls: string[];
  items: { item_name: string; quantity: number }[];
};

export async function loadPublicDeliveryReferences(limit: number): Promise<PublicDeliveryReference[]> {
  const database = getSupabaseAdmin();
  if (!database) return [];
  const { data, error } = await database
    .from("delivery_feedback")
    .select("comment,image_storage_path,created_at,delivery_feedback_images(storage_path,sort_order),orders!inner(status,epic_display_name,order_items(item_name,quantity))")
    .eq("orders.status", "delivered")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;

  const references = (data ?? []).map((reference) => ({
    reference,
    order: Array.isArray(reference.orders) ? reference.orders[0] : reference.orders,
    imagePaths: [
      ...(reference.image_storage_path ? [reference.image_storage_path] : []),
      ...(reference.delivery_feedback_images ?? []).toSorted((left, right) => left.sort_order - right.sort_order).map((image) => image.storage_path),
    ],
  }));
  const paths = references.flatMap(({ imagePaths }) => imagePaths);
  const urls = new Map<string, string>();
  if (paths.length) {
    const signed = await database.storage.from("delivery-feedback").createSignedUrls(paths, PUBLIC_REFERENCE_URL_SECONDS);
    if (signed.error) throw signed.error;
    for (const entry of signed.data ?? []) if (entry.path && entry.signedUrl) urls.set(entry.path, entry.signedUrl);
  }

  return references.map(({ reference, order, imagePaths }) => ({
    recipientName: order?.epic_display_name ?? "Cliente",
    comment: reference.comment,
    createdAt: reference.created_at,
    imageUrls: imagePaths.flatMap((path) => urls.get(path) ?? []),
    items: order?.order_items ?? [],
  }));
}

const cachedPublicDeliveryReferences = unstable_cache(loadPublicDeliveryReferences, ["public-delivery-references"], {
  revalidate: PUBLIC_REFERENCES_REVALIDATE_SECONDS,
  tags: [PUBLIC_REFERENCES_TAG],
});

/** Lista pública, en caché 30 min con los mismos enlaces para que las fotos se reutilicen. */
export function getPublicDeliveryReferences(limit = PUBLIC_REFERENCES_LIMIT): Promise<PublicDeliveryReference[]> {
  return cachedPublicDeliveryReferences(Math.min(Math.max(1, Math.trunc(limit)), PUBLIC_REFERENCES_LIMIT));
}

/** Tras publicar una referencia, la siguiente visita pide la lista nueva. Nunca rompe la publicación. */
export function refreshPublicDeliveryReferences() {
  try {
    revalidateTag(PUBLIC_REFERENCES_TAG, "max");
  } catch (error) {
    console.error("public-references.revalidate.failed", error);
  }
}
