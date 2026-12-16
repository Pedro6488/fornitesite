import { NextResponse } from "next/server";
import { preparePublication, publicationSchema } from "@/features/publications/server/prepare-publication";
import { authorizeStaff } from "@/shared/server/authorize-staff";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Dibuja la imagen para redes. El navegador solo manda qué objetos: nombre, precio e imagen salen del catálogo. */
export async function POST(request: Request) {
  if (!await authorizeStaff(request)) return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  const parsed = publicationSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Elige un diseño y al menos un objeto." }, { status: 400 });
  try {
    const result = await preparePublication(parsed.data, new URL(request.url).origin);
    if ("problem" in result) return NextResponse.json({ error: result.problem }, { status: 409 });
    return new Response(result.image, { headers: { "Content-Type": "image/png", "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("admin.publications.image.failed", error);
    return NextResponse.json({ error: "No fue posible crear la imagen. Intenta de nuevo." }, { status: 502 });
  }
}
