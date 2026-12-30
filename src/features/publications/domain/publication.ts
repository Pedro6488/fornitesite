import { canPurchase, type CatalogItem } from "@/features/catalog/domain/catalog-item";

/** Imágenes para las redes de la tienda: el administrador elige objetos y diseño. */
export type PublicationDesign = "shop" | "leaving" | "featured" | "offer";

export const PUBLICATION_DESIGNS: Record<PublicationDesign, { label: string; hint: string; max: number }> = {
  shop: { label: "En la tienda", hint: "De 1 a 6 objetos con su precio.", max: 6 },
  leaving: { label: "Última oportunidad", hint: "De 1 a 6 objetos que se vayan el mismo día.", max: 6 },
  featured: { label: "Destacado", hint: "Un solo objeto o lote en grande.", max: 1 },
  offer: { label: "Oferta", hint: "Tu título y de 1 a 6 objetos en promoción.", max: 6 },
};

/** Cómo se ve la imagen; sirve para cualquier publicación. */
export type PublicationStyle = "mosaic" | "stage" | "stickers" | "classic";

export const PUBLICATION_STYLES: Record<PublicationStyle, string> = { mosaic: "Mosaico", stage: "Escenario", stickers: "Stickers", classic: "Clásico" };

const DAY_MS = 86_400_000;
const ZONE = "America/Mexico_City";
const DAY_KEY = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const DAY_MONTH = new Intl.DateTimeFormat("es-MX", { timeZone: ZONE, day: "numeric", month: "long" });
const HOUR_MINUTE = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, hour: "numeric", minute: "2-digit", hour12: true });

export const formatMxn = (amount: number) => `$${amount.toLocaleString("en-US")}`;
export const formatVbucks = (amount: number) => amount.toLocaleString("en-US");
export const dayLabel = (date: Date) => DAY_MONTH.format(date);

/** Fortnite publica la salida como 23:59:59.999 UTC: para el cliente son las 6:00 p. m. en punto. */
function leavesAt(item: CatalogItem): Date | null {
  const time = Date.parse(item.availableUntil ?? "");
  return Number.isFinite(time) ? new Date(Math.ceil(time / 60_000) * 60_000) : null;
}

/** Entró con el último cambio de tienda. */
export function isNewItem(item: CatalogItem, now: Date): boolean {
  const entered = Date.parse(item.shopInDate ?? "");
  return Number.isFinite(entered) && entered <= now.getTime() && now.getTime() - entered < DAY_MS;
}

const enteredAt = (item: CatalogItem) => Date.parse(item.shopInDate ?? "") || 0;

/** Lo último que entró a la tienda va primero; lo que no trae fecha, al final. */
export function newestFirst(items: readonly CatalogItem[]): CatalogItem[] {
  return items.toSorted((left, right) => enteredAt(right) - enteredAt(left));
}

/** «Entró hoy», con el día de México: la tienda cambia a las 6:00 p. m. */
export function enteredLabel(item: CatalogItem, now: Date): string | null {
  const time = enteredAt(item);
  if (!time) return null;
  const key = DAY_KEY.format(time);
  if (key === DAY_KEY.format(now)) return "Entró hoy";
  if (key === DAY_KEY.format(new Date(now.getTime() - DAY_MS))) return "Entró ayer";
  return `Entró el ${DAY_MONTH.format(time)}`;
}

export function leavesWithinDay(item: CatalogItem, now: Date): boolean {
  const left = (leavesAt(item)?.getTime() ?? 0) - now.getTime();
  return left > 0 && left <= DAY_MS;
}

export function vbucksSaved(item: CatalogItem): number {
  return Math.max(0, item.regularPriceVbucks - item.finalPriceVbucks);
}

const isBundle = (item: CatalogItem) => item.type === "Lote";

/** Solo se anuncia lo que se puede comprar ahora, con precio y con imagen. */
export function isPublishable(item: CatalogItem, now: Date): boolean {
  return canPurchase(item, now.getTime()) && (item.priceMxn ?? 0) > 0 && Boolean(item.imageUrl);
}

export type Departure = Readonly<{ day: "hoy" | "mañana" | null; date: string; time: string }>;

export function departureOf(item: CatalogItem, now: Date): Departure | null {
  const at = leavesAt(item);
  if (!at) return null;
  const key = DAY_KEY.format(at);
  const day = key === DAY_KEY.format(now) ? "hoy" : key === DAY_KEY.format(new Date(now.getTime() + DAY_MS)) ? "mañana" : null;
  return { day, date: dayLabel(at), time: HOUR_MINUTE.format(at).replace(/\s*AM$/i, " a. m.").replace(/\s*PM$/i, " p. m.") };
}

/** Por qué no se puede crear la imagen con esta selección; `null` si todo está bien. */
export function publicationProblem(design: PublicationDesign, items: readonly CatalogItem[], now: Date): string | null {
  const { max } = PUBLICATION_DESIGNS[design];
  if (!items.length) return "Elige al menos un objeto.";
  if (items.length > max) return max === 1 ? "Este diseño lleva un solo objeto." : `Este diseño lleva máximo ${max} objetos.`;
  const unavailable = items.find((item) => !isPublishable(item, now));
  if (unavailable) return `${unavailable.name} ya no se puede comprar. Quítalo de la selección.`;
  if (design === "leaving") {
    const days = new Set(items.map((item) => leavesAt(item)?.getTime() ?? null));
    if (days.has(null)) return "Alguno de los objetos no tiene fecha de salida.";
    if (days.size > 1) return "Estos objetos se van en fechas distintas. Elige solo los que se van el mismo día.";
  }
  return null;
}

/** «Nuevo» solo cuando todo lo elegido entró con el último cambio de tienda. */
export function shopHeadline(items: readonly CatalogItem[], now: Date): "Nuevo" | "Hoy" {
  return items.every((item) => isNewItem(item, now)) ? "Nuevo" : "Hoy";
}

/** El nombre sin la aclaración entre paréntesis del catálogo: «White Widow (a pluma y tinta)». */
export function shortName(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*$/, "").trim() || name;
}

const STORE_HASHTAGS = ["#Fortnite", "#FortniteMexico", "#TiendaFortnite", "#Pavos", "#SigfriedLootBox"];
/** Secciones de la tienda que no son una marca ni un personaje: como hashtag no dicen nada. */
const GENERIC_SECTIONS = new Set(["pistas de improvisacion", "gestos emblematicos", "tienda de papeles", "el escuadron de companeros", "casillero candente", "diviertete", "no te preocupes"]);
const MAX_COLLABORATION_HASHTAGS = 2;

const withoutAccents = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "");

/** «Tortugas Ninja» → «#TortugasNinja»; `null` si no sirve como hashtag. */
function collaborationHashtag(name: string | null | undefined): string | null {
  const plain = withoutAccents(name ?? "").trim();
  if (!plain || GENERIC_SECTIONS.has(plain.toLowerCase()) || /^lote\b/i.test(plain)) return null;
  const tag = plain.split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((word) => word[0].toUpperCase() + word.slice(1)).join("");
  return /\p{L}/u.test(tag) ? `#${tag}` : null;
}

/** Los de la tienda más las colaboraciones con más objetos elegidos. */
export function publicationHashtags(items: readonly CatalogItem[]): string[] {
  const count = new Map<string, number>();
  for (const item of items) {
    const tag = collaborationHashtag(item.collaboration);
    if (tag) count.set(tag, (count.get(tag) ?? 0) + 1);
  }
  const collaborations = [...count].toSorted((left, right) => right[1] - left[1]).slice(0, MAX_COLLABORATION_HASHTAGS).map(([tag]) => tag);
  return [...new Set([...STORE_HASHTAGS, ...collaborations])];
}

/** Texto para copiar junto con la imagen, con los hashtags al final. */
export function publicationText(design: PublicationDesign, items: readonly CatalogItem[], now: Date): string {
  return items.length ? `${publicationMessage(design, items, now)}\n\n${publicationHashtags(items).join(" ")}` : "";
}

function publicationMessage(design: PublicationDesign, items: readonly CatalogItem[], now: Date): string {
  const prices = items.map((item) => `${shortName(item.name)}: ${formatMxn(item.priceMxn ?? 0)}`).join("\n");
  const one = items.length === 1;
  if (design === "featured") {
    const [item] = items;
    const saved = vbucksSaved(item);
    const until = departureOf(item, now);
    return [
      `⭐ ${shortName(item.name)} por ${formatMxn(item.priceMxn ?? 0)} MXN`,
      saved ? `${formatVbucks(item.finalPriceVbucks)} pavos en lugar de ${formatVbucks(item.regularPriceVbucks)} por separado.` : null,
      `${until ? `Disponible hasta el ${until.date}. ` : ""}Pídelo en sigfriedlootbox.com`,
    ].filter(Boolean).join("\n\n");
  }
  if (design === "offer") return `💥 Oferta en SigfriedLootBox\n\n${prices}\n\n${one ? "Pídelo" : "Pídelos"} en sigfriedlootbox.com`;
  if (design === "leaving") {
    const until = departureOf(items[0], now);
    const when = until ? `${until.day?.toUpperCase() ?? `el ${until.date}`} a las ${until.time} (hora de México)` : "pronto";
    return `⏳ ${one ? "Se va" : "Se van"} ${when}\n\n${prices}\n\n${one ? "Pídelo" : "Pídelos"} antes en sigfriedlootbox.com`;
  }
  const opening = shopHeadline(items, now) === "Nuevo" ? "🔥 Nuevo en la tienda" : "🔥 Hoy en la tienda";
  return `${opening}\n\n${prices}\n\n${one ? "Pídelo" : "¿Cuál te llevas? Pídelo"} en sigfriedlootbox.com`;
}

/** Orden al azar sin sesgo (Fisher-Yates). */
function shuffled<T>(values: readonly T[], random: () => number): T[] {
  const result = [...values];
  for (let last = result.length - 1; last > 0; last -= 1) {
    const other = Math.floor(random() * (last + 1));
    [result[last], result[other]] = [result[other], result[last]];
  }
  return result;
}

/**
 * Selección al azar entre lo más vistoso (atuendos y lotes), sin dos objetos con el mismo nombre.
 * Lo que salió la vez anterior (`previous`) solo se repite si no alcanzan los demás.
 */
export function suggestItems(design: PublicationDesign, items: readonly CatalogItem[], now: Date, previous: readonly string[] = [], random: () => number = Math.random): CatalogItem[] {
  const usable = items.filter((item) => isPublishable(item, now) && (design !== "leaving" || leavesWithinDay(item, now)));
  const outfits = usable.filter((item) => item.type === "Atuendo");
  const bundles = usable.filter((item) => isBundle(item) && vbucksSaved(item) > 0);
  const preferred = design === "featured" ? [bundles, outfits] : design === "leaving" ? [[...outfits, ...bundles]] : [outfits, bundles];
  const pool = preferred.find((group) => group.length) ?? usable;
  const order = shuffled(pool, random);
  const used = new Set(previous);
  const names = new Set<string>();
  return [...order.filter((item) => !used.has(item.mainId)), ...order.filter((item) => used.has(item.mainId))].filter((item) => {
    const name = shortName(item.name);
    if (names.has(name)) return false;
    names.add(name);
    return true;
  }).slice(0, PUBLICATION_DESIGNS[design].max);
}
