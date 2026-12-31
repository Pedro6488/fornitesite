import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { composeBundleImage } from "@/features/catalog/server/compose-bundle-image";

const MAX_BYTES = 12 * 1024 * 1024;
const HOSTS = new Set(["fortnite-api.com", "cdn.fortnite-api.com", "cdn2.unrealengine.com", "fnitem.shop"]);

export type Picture = Readonly<{ src: string; width: number; height: number }>;

/** Las imágenes salen del catálogo, nunca de lo que mande el navegador; aun así solo se aceptan estos sitios. */
async function download(value: string, origin: string): Promise<Buffer> {
  const url = new URL(value, origin);
  // La imagen propia de los lotes se arma aquí mismo: en los previews, pedirla por internet exige iniciar sesión.
  if (value.startsWith("/api/catalog/bundle-image?") && url.origin === origin) {
    const composed = await composeBundleImage(url.searchParams);
    if (!composed) throw new Error("Imagen de lote no válida.");
    return composed;
  }
  if (url.protocol !== "https:" || !HOSTS.has(url.hostname) || url.port || url.username) throw new Error(`Origen de imagen no permitido: ${url.hostname}`);
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(10_000), cache: "no-store" });
  if (!response.ok) throw new Error(`Imagen del catálogo: HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

/** Recorta el espacio vacío alrededor del objeto para que llene su cuadro, y lo deja en un tamaño ligero. */
export async function loadPicture(value: string, origin: string, box: number, { sticker = false, closeUp = false } = {}): Promise<Picture> {
  const input = await download(value, origin);
  if (input.length > MAX_BYTES) throw new Error("Imagen del catálogo demasiado grande.");
  const full = await sharp(input, { limitInputPixels: 20_000_000 }).ensureAlpha().png().toBuffer();
  // Una imagen lisa no se puede recortar: se usa completa.
  let trimmed: Buffer = await sharp(full).trim().toBuffer().catch(() => full);
  if (closeUp) trimmed = await cropFigure(trimmed);
  const sized = await sharp(trimmed).resize(box, box, { fit: "inside" }).png().toBuffer();
  const { data, info } = await sharp(sticker ? await asSticker(sized) : sized).png().toBuffer({ resolveWithObject: true });
  return { src: `data:image/png;base64,${data.toString("base64")}`, width: info.width, height: info.height };
}

/** De un personaje de pie deja de la cabeza a los muslos, para que se vea más grande. */
async function cropFigure(input: Buffer): Promise<Buffer> {
  const { width = 0, height = 0 } = await sharp(input).metadata();
  if (height / width <= 1.35) return input;
  const upper = await sharp(input).extract({ left: 0, top: 0, width, height: Math.round(height * 0.62) }).png().toBuffer();
  return sharp(upper).trim().toBuffer().catch(() => upper);
}

const STICKER_BORDER = 15;

/** Le pone un borde blanco alrededor de la silueta, como una calcomanía. */
async function asSticker(input: Buffer): Promise<Buffer> {
  const margin = STICKER_BORDER * 2;
  const { data, info } = await sharp(input).extend({ top: margin, bottom: margin, left: margin, right: margin, background: "#0000" }).raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  // La sombra del piso es semitransparente: sin ella, el borde sigue al personaje.
  const solid = Buffer.alloc(width * height);
  let before = 0, after = 0, light = 0;
  for (let pixel = 0; pixel < solid.length; pixel += 1) {
    const alpha = data[pixel * 4 + 3];
    solid[pixel] = Math.max(0, Math.min(255, (alpha - 150) * 3));
    before += alpha; after += solid[pixel];
    light += solid[pixel] * Math.min(data[pixel * 4], data[pixel * 4 + 1], data[pixel * 4 + 2]);
  }
  // Un objeto casi todo transparente (un holograma) se deja como está.
  if (after < before * 0.5) for (let pixel = 0; pixel < solid.length; pixel += 1) solid[pixel] = data[pixel * 4 + 3];
  else for (let pixel = 0; pixel < solid.length; pixel += 1) data[pixel * 4 + 3] = solid[pixel];
  const raw = { width, height, channels: 1 as const };
  const outline = await sharp(solid, { raw }).blur(STICKER_BORDER * 0.6).linear(9, -120).extractChannel(0).raw().toBuffer();
  // Una silueta blanca se perdería dentro de un borde blanco.
  const background = light > after * 225 ? "#090c19" : "#fff";
  const border = await sharp({ create: { width, height, channels: 3, background } }).joinChannel(outline, { raw }).png().toBuffer();
  const object = await sharp(data, { raw: { width, height, channels: 4 } }).png().toBuffer();
  return sharp(await sharp(border).composite([{ input: object }]).png().toBuffer()).trim({ background: "#0000" }).png().toBuffer();
}

async function readBrand() {
  const [extraBold, semiBold, lilita, logo] = await Promise.all([
    readFile(join(process.cwd(), "public/fonts/barlow-condensed/BarlowCondensed-ExtraBold.ttf")),
    readFile(join(process.cwd(), "public/fonts/barlow-condensed/BarlowCondensed-SemiBold.ttf")),
    readFile(join(process.cwd(), "public/fonts/lilita-one/LilitaOne-Regular.ttf")),
    readFile(join(process.cwd(), "public/games/logofin.png")).then((file) => sharp(file).resize(144, 144, { fit: "inside" }).png().toBuffer()),
  ]);
  return { extraBold, semiBold, lilita, logo: `data:image/png;base64,${logo.toString("base64")}` };
}

export type Brand = Awaited<ReturnType<typeof readBrand>>;
let brand: Promise<Brand> | null = null;

export function loadBrand(): Promise<Brand> {
  brand ??= readBrand().catch((error) => { brand = null; throw error; });
  return brand;
}
