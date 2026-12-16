import { NextResponse } from "next/server";
import { z } from "zod";
import { getCatalogService } from "@/features/catalog/server/get-catalog";
import { publicationProblem } from "@/features/publications/domain/publication";
import { drawPublication } from "@/features/publications/server/publication-image";
import { authorizeStaff } from "@/shared/server/authorize-staff";

export const runtime = "nodejs";
export const maxDuration = 60;

const bodySchema = z.object({
  design: z.enum(["shop", "leaving", "featured"]),
  style: z.enum(["mosaic", "stage", "stickers", "classic"]).default("mosaic"),
  itemIds: z.array(z.string().min(1).max(300)).min(1).max(6),
});

/** Dibuja la imagen para redes. El navegador solo manda qué objetos: nombre, precio e imagen salen del catálogo. */
export async function POST(request: Request) {
  if (!await authorizeStaff(request)) return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Elige un diseño y al menos un objeto." }, { status: 400 });
  const { design, style } = parsed.data;
  const itemIds = [...new Set(parsed.data.itemIds)];
  try {
    const catalog = new Map((await (await getCatalogService()).list()).map((item) => [item.mainId, item]));
    const items = itemIds.flatMap((id) => catalog.get(id) ?? []);
    if (items.length !== itemIds.length) return NextResponse.json({ error: "Alguno de los objetos ya salió de la tienda. Actualiza el catálogo." }, { status: 409 });
    const now = new Date();
    const problem = publicationProblem(design, items, now);
    if (problem) return NextResponse.json({ error: problem }, { status: 409 });
    const image = await drawPublication({ design, style, items, now, origin: new URL(request.url).origin });
    return new Response(image, { headers: { "Content-Type": "image/png", "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("admin.publications.image.failed", error);
    return NextResponse.json({ error: "No fue posible crear la imagen. Intenta de nuevo." }, { status: 502 });
  }
}
