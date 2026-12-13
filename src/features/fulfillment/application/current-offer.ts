import type { CatalogItem } from "@/features/catalog/domain/catalog-item";
import type { DeliveryItem } from "./deliver-order";

/** Los lotes sin `bundle.id` se guardan con su offerId (o su posición) como mainId: no es un id estable. */
const UNSTABLE_MAIN_ID = /^(v2:|bundle-offer-)/;

/**
 * Busca el offerId vigente de un objeto ya comprado. Si un lote cambió de offerId, su mainId
 * también cambió: se reconoce por nombre y precio, y solo si hay una única coincidencia.
 */
export function findCurrentOffer(
  item: Pick<DeliveryItem, "itemMainId" | "offerId" | "name" | "vbucksPrice">,
  catalog: readonly CatalogItem[],
): string | null {
  if (catalog.some((entry) => entry.offerId === item.offerId)) return item.offerId;
  const sameId = catalog.find((entry) => entry.mainId === item.itemMainId && entry.offerId);
  if (sameId) return sameId.offerId;
  if (!UNSTABLE_MAIN_ID.test(item.itemMainId)) return null;
  const matches = catalog.filter((entry) => entry.offerId && entry.name === item.name && entry.finalPriceVbucks === item.vbucksPrice);
  return matches.length === 1 ? matches[0].offerId : null;
}
