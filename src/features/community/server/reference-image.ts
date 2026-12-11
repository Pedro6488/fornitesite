import sharp from "sharp";

/**
 * Las referencias se muestran a todos los visitantes, así que cada byte de la foto sale de
 * Supabase Storage muchas veces. Una foto de celular pesa 2-4 MB; a 1280 px en WebP queda en
 * ~100-200 KB y se sigue viendo bien ampliada.
 */
export const REFERENCE_IMAGE_MAX_SIDE = 1280;
export const REFERENCE_IMAGE_QUALITY = 78;
export const REFERENCE_IMAGE_TYPE = "image/webp";
/** El nombre de cada archivo es un UUID que no se reescribe: el navegador puede guardarlo un año. */
export const REFERENCE_IMAGE_CACHE_CONTROL = "31536000";

export async function toReferenceImage(input: Buffer): Promise<Buffer> {
  return sharp(input, { limitInputPixels: 40_000_000 })
    .rotate()
    .resize({ width: REFERENCE_IMAGE_MAX_SIDE, height: REFERENCE_IMAGE_MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: REFERENCE_IMAGE_QUALITY })
    .toBuffer();
}
