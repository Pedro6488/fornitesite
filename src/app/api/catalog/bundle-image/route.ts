import { composeBundleImage } from "@/features/catalog/server/compose-bundle-image";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const output = await composeBundleImage(new URL(request.url).searchParams);
    if (!output) return new Response("Invalid bundle assets", { status: 400 });
    return new Response(new Uint8Array(output), { headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=86400, s-maxage=604800"
    } });
  } catch (error) {
    console.error("catalog.bundle-image.failed", error);
    return new Response("Bundle image unavailable", { status: 502 });
  }
}
