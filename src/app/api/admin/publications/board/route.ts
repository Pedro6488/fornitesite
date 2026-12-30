import { NextResponse } from "next/server";
import { z } from "zod";
import { getCatalogService } from "@/features/catalog/server/get-catalog";
import { boardPages } from "@/features/publications/domain/shop-board";
import { drawBoard } from "@/features/publications/server/board-image";
import { authorizeStaff } from "@/shared/server/authorize-staff";

export const runtime = "nodejs";
export const maxDuration = 60;

const bodySchema = z.object({ scope: z.enum(["new", "all", "leaving"]), page: z.number().int().min(1).max(100) });

/** Una página por petición: la tienda completa en una sola no cabría en el tiempo de la función. */
export async function POST(request: Request) {
  if (!await authorizeStaff(request)) return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Elige qué parte de la tienda quieres." }, { status: 400 });
  const { scope, page } = parsed.data;
  try {
    const now = new Date();
    const pages = boardPages(scope, await (await getCatalogService()).list(), now);
    if (page > pages.length) return NextResponse.json({ error: "La tienda cambió. Actualiza el catálogo." }, { status: 409 });
    const image = await drawBoard({ scope, page: pages[page - 1], number: page, total: pages.length, now, origin: new URL(request.url).origin });
    return new Response(image, { headers: { "Content-Type": "image/png", "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("admin.publications.board.failed", error);
    return NextResponse.json({ error: "No fue posible crear la imagen. Intenta de nuevo." }, { status: 502 });
  }
}
