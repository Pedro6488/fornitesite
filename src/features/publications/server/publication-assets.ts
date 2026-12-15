import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const MAX_BYTES = 12 * 1024 * 1024;
const HOSTS = new Set(["fortnite-api.com", "cdn.fortnite-api.com", "cdn2.unrealengine.com", "fnitem.shop"]);

export type Picture = Readonly<{ src: string; width: number; height: number }>;

/** Las imágenes salen del catálogo, nunca de lo que mande el navegador; aun así solo se aceptan estos sitios. */
function pictureUrl(value: string, origin: string): URL {
  const url = new URL(value, origin);
  const ours = value.startsWith("/api/catalog/bundle-image?") && url.origin === origin;
  if (!ours && (url.protocol !== "https:" || !HOSTS.has(url.hostname) || url.port || url.username)) throw new Error(`Origen de imagen no permitido: ${url.hostname}`);
  return url;
}

/** Recorta el espacio vacío alrededor del objeto para que llene su cuadro, y lo deja en un tamaño ligero. */
export async function loadPicture(value: string, origin: string, box: number): Promise<Picture> {
  const response = await fetch(pictureUrl(value, origin), { redirect: "error", signal: AbortSignal.timeout(10_000), cache: "no-store" });
  if (!response.ok) throw new Error(`Imagen del catálogo: HTTP ${response.status}`);
  const input = Buffer.from(await response.arrayBuffer());
  if (input.length > MAX_BYTES) throw new Error("Imagen del catálogo demasiado grande.");
  const full = await sharp(input, { limitInputPixels: 20_000_000 }).ensureAlpha().png().toBuffer();
  // Una imagen lisa no se puede recortar: se usa completa.
  const trimmed = await sharp(full).trim().toBuffer().catch(() => full);
  const { data, info } = await sharp(trimmed).resize(box, box, { fit: "inside" }).png().toBuffer({ resolveWithObject: true });
  return { src: `data:image/png;base64,${data.toString("base64")}`, width: info.width, height: info.height };
}

async function readBrand() {
  const [extraBold, semiBold, logo] = await Promise.all([
    readFile(join(process.cwd(), "public/fonts/barlow-condensed/BarlowCondensed-ExtraBold.ttf")),
    readFile(join(process.cwd(), "public/fonts/barlow-condensed/BarlowCondensed-SemiBold.ttf")),
    readFile(join(process.cwd(), "public/games/logofin.png")).then((file) => sharp(file).resize(144, 144, { fit: "inside" }).png().toBuffer()),
  ]);
  return { extraBold, semiBold, logo: `data:image/png;base64,${logo.toString("base64")}` };
}

export type Brand = Awaited<ReturnType<typeof readBrand>>;
let brand: Promise<Brand> | null = null;

export function loadBrand(): Promise<Brand> {
  brand ??= readBrand().catch((error) => { brand = null; throw error; });
  return brand;
}
