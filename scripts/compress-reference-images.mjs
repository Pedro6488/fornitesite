// Reduce una sola vez las fotos de referencias que se subieron antes de que el sitio las
// reduzca solo (src/features/community/server/reference-image.ts usa los mismos valores).
//
//   node --env-file=.env.production scripts/compress-reference-images.mjs            # solo muestra qué haría
//   node --env-file=.env.production scripts/compress-reference-images.mjs --apply    # sube las nuevas y cambia las filas
//   node --env-file=.env.production scripts/compress-reference-images.mjs --remove-old  # un día después: borra las originales
//
// Las originales no se borran en --apply: la lista pública vive 30 min en caché con los
// enlaces viejos, y borrarlas en ese momento dejaría imágenes rotas.
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const BUCKET = "delivery-feedback";
const MAX_SIDE = 1280;
const QUALITY = 78;
const CACHE_CONTROL = "31536000";
const OLD_FILES = "output/old-reference-images.json";

const apply = process.argv.includes("--apply");
const removeOld = process.argv.includes("--remove-old");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY (usa --env-file).");
const database = createClient(url, key, { auth: { persistSession: false } });
const storage = database.storage.from(BUCKET);

if (removeOld) {
  if (!existsSync(OLD_FILES)) throw new Error(`No existe ${OLD_FILES}: primero corre --apply.`);
  const paths = JSON.parse(readFileSync(OLD_FILES, "utf8"));
  for (let index = 0; index < paths.length; index += 100) {
    const { error } = await storage.remove(paths.slice(index, index + 100));
    if (error) throw error;
  }
  writeFileSync(OLD_FILES, "[]\n");
  console.log(`Borradas ${paths.length} fotos originales.`);
  process.exit(0);
}

const [images, legacy] = await Promise.all([
  database.from("delivery_feedback_images").select("id,storage_path"),
  database.from("delivery_feedback").select("id,image_storage_path").not("image_storage_path", "is", null),
]);
if (images.error) throw images.error;
if (legacy.error) throw legacy.error;

const targets = [
  ...images.data.map((row) => ({ table: "delivery_feedback_images", id: row.id, path: row.storage_path, columns: { path: "storage_path", type: "mime_type", size: "size_bytes" } })),
  ...legacy.data.map((row) => ({ table: "delivery_feedback", id: row.id, path: row.image_storage_path, columns: { path: "image_storage_path", type: "image_mime_type", size: "image_size_bytes" } })),
];

const oldPaths = existsSync(OLD_FILES) ? JSON.parse(readFileSync(OLD_FILES, "utf8")) : [];
let before = 0;
let after = 0;
let changed = 0;
for (const target of targets) {
  const download = await storage.download(target.path);
  if (download.error) { console.warn(`No se pudo bajar ${target.path}: ${download.error.message}`); continue; }
  const original = Buffer.from(await download.data.arrayBuffer());
  const reduced = await sharp(original, { limitInputPixels: 40_000_000 }).rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: QUALITY }).toBuffer();
  before += original.length;
  if (reduced.length >= original.length * 0.9) { after += original.length; continue; }
  after += reduced.length;
  changed += 1;
  console.log(`${target.path}: ${(original.length / 1024).toFixed(0)} KB → ${(reduced.length / 1024).toFixed(0)} KB`);
  if (!apply) continue;

  const folder = target.path.slice(0, target.path.lastIndexOf("/") + 1);
  const path = `${folder}${randomUUID()}.webp`;
  const upload = await storage.upload(path, reduced, { contentType: "image/webp", cacheControl: CACHE_CONTROL, upsert: false });
  if (upload.error) { console.warn(`No se pudo subir ${path}: ${upload.error.message}`); continue; }
  const update = await database.from(target.table)
    .update({ [target.columns.path]: path, [target.columns.type]: "image/webp", [target.columns.size]: reduced.length })
    .eq("id", target.id);
  if (update.error) {
    await storage.remove([path]);
    console.warn(`No se pudo actualizar ${target.table} ${target.id}: ${update.error.message}`);
    continue;
  }
  oldPaths.push(target.path);
}

if (apply) {
  mkdirSync("output", { recursive: true });
  writeFileSync(OLD_FILES, `${JSON.stringify(oldPaths, null, 2)}\n`);
}
const mb = (bytes) => (bytes / 1024 / 1024).toFixed(1);
console.log(`${targets.length} fotos · ${changed} se reducen · ${mb(before)} MB → ${mb(after)} MB${apply ? "" : " (simulación: agrega --apply)"}`);
if (apply && changed) console.log(`Originales guardadas en ${OLD_FILES}. Bórralas mañana con --remove-old.`);
