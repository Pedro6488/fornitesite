import { NextResponse } from "next/server";
import { z } from "zod";
import { FacebookError, getFacebookPage, publishToFacebook } from "@/features/publications/server/facebook-page";
import { preparePublication, publicationSchema } from "@/features/publications/server/prepare-publication";
import { authorizeStaff } from "@/shared/server/authorize-staff";

export const runtime = "nodejs";
export const maxDuration = 60;

const bodySchema = publicationSchema.extend({ text: z.string().trim().min(1).max(5000) });

/** Qué página está conectada. Sin configurar, `page` y `problem` van vacíos y el panel no muestra el botón. */
export async function GET(request: Request) {
  if (!await authorizeStaff(request)) return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  try {
    return NextResponse.json({ page: (await getFacebookPage())?.name ?? null, problem: null });
  } catch (error) {
    if (!(error instanceof FacebookError)) throw error;
    return NextResponse.json({ page: null, problem: error.message });
  }
}

/** Vuelve a dibujar la imagen, para no publicar algo que ya salió de la tienda, y la publica en la página. */
export async function POST(request: Request) {
  if (!await authorizeStaff(request)) return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Revisa los objetos y el texto de la publicación." }, { status: 400 });
  const { text, ...publication } = parsed.data;
  try {
    const page = await getFacebookPage();
    if (!page) return NextResponse.json({ error: "Falta conectar la página de Facebook." }, { status: 503 });
    const result = await preparePublication(publication, new URL(request.url).origin);
    if ("problem" in result) return NextResponse.json({ error: result.problem }, { status: 409 });
    return NextResponse.json(await publishToFacebook(result.image, text));
  } catch (error) {
    if (error instanceof FacebookError) return NextResponse.json({ error: error.message }, { status: 502 });
    console.error("admin.publications.facebook.failed", error);
    return NextResponse.json({ error: "No fue posible crear la imagen. No se publicó nada." }, { status: 502 });
  }
}
