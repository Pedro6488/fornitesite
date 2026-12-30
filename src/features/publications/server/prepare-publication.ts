import { z } from "zod";
import { getCatalogService } from "@/features/catalog/server/get-catalog";
import { publicationProblem } from "../domain/publication";
import { drawPublication } from "./publication-image";

export const publicationSchema = z.object({
  design: z.enum(["shop", "leaving", "featured", "offer"]),
  offer: z.object({ title: z.string().trim().min(1).max(24), promo: z.string().trim().max(40).default(""), until: z.string().trim().max(48).default("") }).optional(),
  style: z.enum(["mosaic", "stage", "stickers", "classic"]).default("mosaic"),
  itemIds: z.array(z.string().min(1).max(300)).min(1).max(6),
});

/** Dibuja la imagen con los datos del catálogo. `problem` explica por qué ya no se puede con esos objetos. */
export async function preparePublication(input: z.infer<typeof publicationSchema>, origin: string): Promise<{ image: ArrayBuffer } | { problem: string }> {
  const itemIds = [...new Set(input.itemIds)];
  const catalog = new Map((await (await getCatalogService()).list()).map((item) => [item.mainId, item]));
  const items = itemIds.flatMap((id) => catalog.get(id) ?? []);
  if (items.length !== itemIds.length) return { problem: "Alguno de los objetos ya salió de la tienda. Actualiza el catálogo." };
  if (input.design === "offer" && !input.offer) return { problem: "Escribe el título de la oferta." };
  const now = new Date();
  const problem = publicationProblem(input.design, items, now);
  if (problem) return { problem };
  return { image: await drawPublication({ design: input.design, style: input.style, offer: input.offer, items, now, origin }) };
}
