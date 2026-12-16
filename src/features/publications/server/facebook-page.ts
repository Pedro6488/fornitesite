import sharp from "sharp";

const GRAPH = "https://graph.facebook.com/v27.0";

type GraphError = { code?: number; error_subcode?: number };
type GraphBody = { id?: string; name?: string; post_id?: string; error?: GraphError };

/** Falla con un mensaje que se puede mostrar en el panel. */
export class FacebookError extends Error {}

function config() {
  const pageId = process.env.FACEBOOK_PAGE_ID?.trim();
  const token = process.env.FACEBOOK_PAGE_TOKEN?.trim();
  return pageId && token ? { pageId, token } : null;
}

function explain({ code = 0 }: GraphError): string {
  if (code === 190 || code === 102) return "La conexión con Facebook venció o se canceló. Genera una llave nueva y actualízala en Vercel.";
  if (code === 10 || (code >= 200 && code < 300)) return "La llave de Facebook no tiene permiso para publicar en la página.";
  if (code === 368) return "Facebook bloqueó por ahora las publicaciones de la página. Revisa los avisos en Facebook antes de intentar de nuevo.";
  if (code === 506) return "Facebook la rechazó porque es igual a tu publicación anterior. Cambia el texto.";
  if ([4, 17, 32, 80001].includes(code)) return "Facebook pidió esperar por demasiadas solicitudes. Intenta en un rato.";
  return `Facebook rechazó la solicitud${code ? ` (código ${code})` : ""}.`;
}

async function read(response: Response, event: string): Promise<GraphBody> {
  const body = await response.json().catch(() => ({})) as GraphBody;
  if (response.ok && !body.error) return body;
  // El mensaje de Meta puede traer la llave escrita: al registro solo van los códigos.
  console.error(event, { status: response.status, code: body.error?.code, subcode: body.error?.error_subcode });
  throw new FacebookError(explain(body.error ?? {}));
}

/** Nombre de la página conectada, o null si no se ha configurado. Comprueba que la llave sea de esa página y no del perfil personal. */
export async function getFacebookPage(): Promise<{ name: string } | null> {
  const settings = config();
  if (!settings) return null;
  const response = await fetch(`${GRAPH}/me?fields=id,name`, { headers: { Authorization: `Bearer ${settings.token}` }, cache: "no-store", signal: AbortSignal.timeout(10_000) })
    .catch(() => { throw new FacebookError("No se pudo conectar con Facebook. Intenta de nuevo."); });
  const body = await read(response, "facebook.page.failed");
  if (body.id !== settings.pageId) throw new FacebookError("La llave de Facebook no corresponde a la página configurada. Revisa FACEBOOK_PAGE_ID y FACEBOOK_PAGE_TOKEN en Vercel.");
  return { name: body.name ?? "tu página" };
}

/** Publica la imagen con su texto y devuelve el enlace. */
export async function publishToFacebook(image: ArrayBuffer, text: string): Promise<{ url: string }> {
  const settings = config();
  if (!settings) throw new FacebookError("Falta conectar la página de Facebook.");
  // Facebook admite hasta 4 MB por foto: en JPEG queda muy por debajo.
  const photo = await sharp(Buffer.from(image)).jpeg({ quality: 92, chromaSubsampling: "4:4:4" }).toBuffer();
  const form = new FormData();
  form.set("caption", text);
  form.set("source", new Blob([new Uint8Array(photo)], { type: "image/jpeg" }), "publicacion.jpg");
  // Si se corta después de enviar, la publicación pudo haber salido: no se reintenta sola.
  const unknown = "Facebook no confirmó la publicación. Revisa tu página antes de intentar otra vez, para no repetirla.";
  const response = await fetch(`${GRAPH}/${encodeURIComponent(settings.pageId)}/photos`, { method: "POST", headers: { Authorization: `Bearer ${settings.token}` }, body: form, signal: AbortSignal.timeout(30_000) })
    .catch(() => { throw new FacebookError(unknown); });
  const body = await read(response, "facebook.publish.failed");
  const id = body.post_id ?? body.id;
  if (!id) throw new FacebookError(unknown);
  return { url: `https://www.facebook.com/${id}` };
}
