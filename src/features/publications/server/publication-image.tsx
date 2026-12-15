import { ImageResponse } from "next/og";
import type { CSSProperties, ReactNode } from "react";
import type { CatalogItem } from "@/features/catalog/domain/catalog-item";
import { dayLabel, departureOf, formatMxn, formatVbucks, shopHeadline, shortName, vbucksSaved, type PublicationDesign } from "../domain/publication";
import { loadBrand, loadPicture, type Brand, type Picture } from "./publication-assets";

/** Vertical 4:5: el formato que más espacio ocupa en Facebook e Instagram. */
export const PUBLICATION_WIDTH = 1080;
export const PUBLICATION_HEIGHT = 1350;

const SIDE = 56;
const CONTENT = PUBLICATION_WIDTH - SIDE * 2;
const FOOTER = 128;
const ART_BOTTOM = PUBLICATION_HEIGHT - FOOTER - 30;
const GAP = 18;
const LIME = "#d6ff45";
const INK = "#090c19";

type Entry = Readonly<{ item: CatalogItem; picture: Picture }>;
type Theme = Readonly<{ background: string; card: string; label: string; accent: string; price: string; tagColor: string; tagInk: string }>;

const THEMES: Record<PublicationDesign, Theme> = {
  shop: { background: "linear-gradient(215deg, #3a1f86 0%, #171039 34%, #090c19 62%)", card: "linear-gradient(180deg, #28306a, #151a31)", label: "#0d1124", accent: LIME, price: LIME, tagColor: LIME, tagInk: INK },
  leaving: { background: "linear-gradient(160deg, #4a0d22 0%, #12060f 60%)", card: "linear-gradient(180deg, #7a1f3c, #2a0c1b)", label: "#12060f", accent: "#ff5c78", price: "#ffd479", tagColor: "#ff3d5f", tagInk: "#ffffff" },
  featured: { background: "linear-gradient(165deg, #1769d2 0%, #0a2a66 66%, #081c47 100%)", card: "", label: "", accent: "#ffd93b", price: LIME, tagColor: LIME, tagInk: INK },
};

/** La letra más grande con la que el texto cabe en `lines` renglones. El ancho por letra es el de Barlow Condensed en mayúsculas. */
function fitText(text: string, width: number, lines: number, sizes: readonly number[]): number {
  return sizes.find((size) => {
    const perLine = Math.floor(width / (size * 0.45));
    let used = 1, length = 0;
    for (const word of text.split(/\s+/)) {
      if (word.length > perLine) return false;
      if (length && length + 1 + word.length > perLine) { used += 1; length = word.length; }
      else length += (length ? 1 : 0) + word.length;
    }
    return used <= lines;
  }) ?? sizes[sizes.length - 1];
}

function contain(picture: Picture, width: number, height: number) {
  const scale = Math.min(width / picture.width, height / picture.height);
  return { width: Math.round(picture.width * scale), height: Math.round(picture.height * scale) };
}

/** Va encima del personaje: recortar la imagen no la quita. */
function Watermark({ left, top, size }: { left: number; top: number; size: number }) {
  const width = size * 9;
  return <div style={{ position: "absolute", display: "flex", justifyContent: "center", left: left - width / 2, top: top - size / 2, width, fontSize: size, lineHeight: 1, letterSpacing: 1, color: "rgba(255,255,255,.42)", textShadow: "0 1px 3px rgba(0,0,0,.5)", transform: "rotate(-18deg)" }}>SIGFRIEDLOOTBOX</div>;
}

const line: CSSProperties = { display: "flex", textTransform: "uppercase" };

function Headline({ first, second, size, accent }: { first: string; second: string; size: number; accent: string }) {
  return <div style={{ position: "absolute", display: "flex", flexDirection: "column", left: SIDE + 16, top: 146, fontSize: size, lineHeight: 0.9, transform: "skewX(-9deg)" }}>
    <div style={line}>{first}</div>
    <div style={{ ...line, color: accent }}>{second}</div>
  </div>;
}

function Frame({ brand, theme, tag, children }: { brand: Brand; theme: Theme; tag: string; children: ReactNode }) {
  return <div style={{ position: "relative", display: "flex", width: "100%", height: "100%", overflow: "hidden", color: "#f7f8ff", fontFamily: "Barlow", fontWeight: 800, backgroundImage: theme.background }}>
    <div style={{ position: "absolute", display: "flex", alignItems: "center", justifyContent: "space-between", left: SIDE, top: 46, width: CONTENT }}>
      <div style={{ display: "flex", alignItems: "center", fontSize: 44 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Satori dibuja <img>, no next/image. */}
        <img src={brand.logo} width={72} height={72} alt="" style={{ marginRight: 16, objectFit: "contain" }} />
        <span>Sigfried</span><span style={{ color: LIME }}>LootBox</span>
      </div>
      <div style={{ ...line, padding: "8px 24px", fontSize: 30, background: theme.tagColor, color: theme.tagInk, transform: "skewX(-9deg)" }}>{tag}</div>
    </div>
    {children}
    <div style={{ position: "absolute", display: "flex", alignItems: "center", justifyContent: "space-between", left: 0, bottom: 0, width: PUBLICATION_WIDTH, height: FOOTER, padding: `0 ${SIDE}px`, background: LIME, color: INK }}>
      <div style={{ ...line, fontSize: 52 }}>sigfriedlootbox.com</div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", fontSize: 25, fontWeight: 600, lineHeight: 1.25 }}>
        <span>Precios en pesos mexicanos (MXN)</span><span>Tienda independiente, no afiliada a Epic Games</span>
      </div>
    </div>
  </div>;
}

function Card({ entry, width, height, theme, last }: { entry: Entry; width: number; height: number; theme: Theme; last: boolean }) {
  const narrow = width < 260;
  const labelHeight = narrow ? 132 : 112;
  const art = contain(entry.picture, width - 20, height - labelHeight - 16);
  const artHeight = height - labelHeight;
  const price = formatMxn(entry.item.priceMxn ?? 0);
  const priceSize = 54;
  const name = shortName(entry.item.name);
  const nameWidth = width - 32 - (narrow ? 0 : 12 + price.length * priceSize * 0.5);
  return <div style={{ position: "relative", display: "flex", width, height, marginRight: last ? 0 : GAP, overflow: "hidden", backgroundImage: theme.card, borderBottom: `6px solid ${theme.accent}` }}>
    {/* eslint-disable-next-line @next/next/no-img-element -- Satori dibuja <img>, no next/image. */}
    <img src={entry.picture.src} alt="" width={art.width} height={art.height} style={{ position: "absolute", left: (width - art.width) / 2, top: 8 + (artHeight - 16 - art.height) / 2 }} />
    <Watermark left={width / 2} top={artHeight * 0.56} size={Math.min(46, width * 0.11)} />
    <div style={{ position: "absolute", display: "flex", flexDirection: narrow ? "column" : "row", alignItems: narrow ? "flex-start" : "center", justifyContent: narrow ? "center" : "space-between", left: 0, bottom: 0, width, height: labelHeight, padding: "0 16px", background: theme.label }}>
      <div style={{ ...line, width: nameWidth, fontSize: fitText(name, nameWidth, 2, [34, 30, 27, 24, 21]), lineHeight: 1 }}>{name}</div>
      <div style={{ display: "flex", fontSize: priceSize, lineHeight: 1.1, color: theme.price }}>{price}</div>
    </div>
  </div>;
}

/** Un renglón mientras quepan (`perRow`); con más objetos, dos. */
function Cards({ entries, top, bottom, theme, perRow = 3 }: { entries: readonly Entry[]; top: number; bottom: number; theme: Theme; perRow?: number }) {
  const first = entries.length <= perRow ? entries.length : Math.ceil(entries.length / 2);
  const rows = [entries.slice(0, first), entries.slice(first)].filter((row) => row.length);
  const height = (bottom - top - GAP * (rows.length - 1)) / rows.length;
  return <div style={{ position: "absolute", display: "flex", flexDirection: "column", left: SIDE, top, width: CONTENT, height: bottom - top, justifyContent: "space-between" }}>
    {rows.map((row, index) => <div key={index} style={{ display: "flex" }}>
      {row.map((entry, position) => <Card key={entry.item.mainId} entry={entry} width={(CONTENT - GAP * (row.length - 1)) / row.length} height={height} theme={theme} last={position === row.length - 1} />)}
    </div>)}
  </div>;
}

function ShopDesign({ entries, brand, now }: { entries: readonly Entry[]; brand: Brand; now: Date }) {
  const theme = THEMES.shop;
  return <Frame brand={brand} theme={theme} tag={dayLabel(now)}>
    <Headline first={`${shopHeadline(entries.map((entry) => entry.item), now)} en`} second="la tienda" size={142} accent={theme.accent} />
    <Cards entries={entries} top={430} bottom={ART_BOTTOM} theme={theme} />
  </Frame>;
}

function LeavingDesign({ entries, brand, now }: { entries: readonly Entry[]; brand: Brand; now: Date }) {
  const theme = THEMES.leaving;
  const until = departureOf(entries[0].item, now);
  // Con varios objetos, el lote con descuento va aparte y ancho: es la mejor compra.
  const bundle = entries.length > 2 ? entries.find((entry) => entry.item.type === "Lote" && vbucksSaved(entry.item) > 0) : undefined;
  const art = bundle && contain(bundle.picture, 190, 158);
  const bundleName = bundle ? shortName(bundle.item.name) : "";
  return <Frame brand={brand} theme={theme} tag="Última oportunidad">
    <Headline first={entries.length === 1 ? "Se va" : "Se van"} second={until?.day ?? until?.date ?? "pronto"} size={until?.day || !until ? 150 : 124} accent={theme.accent} />
    {until && <div style={{ position: "absolute", display: "flex", flexDirection: "column", alignItems: "flex-end", right: SIDE, top: 170, fontSize: 32, fontWeight: 600 }}>
      <span>{entries.length === 1 ? "Disponible" : "Disponibles"} hasta las</span>
      <span style={{ fontSize: 92, fontWeight: 800, lineHeight: 1.1 }}>{until.time}</span>
      <span>hora de México</span>
    </div>}
    <Cards entries={entries.filter((entry) => entry !== bundle)} top={450} bottom={bundle ? ART_BOTTOM - 196 : ART_BOTTOM} theme={theme} perRow={bundle ? 4 : 3} />
    {bundle && art && <div style={{ position: "absolute", display: "flex", alignItems: "center", left: SIDE, top: ART_BOTTOM - 178, width: CONTENT, height: 178, padding: "0 28px", background: theme.label, border: `3px solid ${theme.accent}` }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Satori dibuja <img>, no next/image. */}
      <img src={bundle.picture.src} alt="" width={art.width} height={art.height} />
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, flexShrink: 1, width: 400, margin: "0 24px" }}>
        <div style={{ ...line, fontSize: fitText(bundleName, 440, 2, [54, 46, 40, 34, 28]), lineHeight: 1 }}>{bundleName}</div>
        <div style={{ display: "flex", marginTop: 8, fontSize: 27, fontWeight: 600 }}>{formatVbucks(bundle.item.regularPriceVbucks)} pavos por separado, {formatVbucks(bundle.item.finalPriceVbucks)} en lote</div>
      </div>
      <div style={{ display: "flex", fontSize: 92, color: theme.price }}>{formatMxn(bundle.item.priceMxn ?? 0)}</div>
    </div>}
  </Frame>;
}

function FeaturedDesign({ entries: [entry], brand, now }: { entries: readonly Entry[]; brand: Brand; now: Date }) {
  const theme = THEMES.featured;
  const { item, picture } = entry;
  const bundle = item.type === "Lote";
  const name = shortName(item.name);
  const title = bundle ? name.replace(/^Lote\s+/i, "") : name;
  const size = fitText(title, CONTENT - 40, 2, [170, 148, 126, 108, 92, 78, 66]);
  const kicker = Math.min(size, 120);
  const titleLines = fitText(title, CONTENT - 40, 1, [size, 1]) === size ? 1 : 2;
  const artTop = 150 + kicker * 0.95 + size * 0.95 * titleLines + 20;
  const artHeight = ART_BOTTOM - 180 - artTop;
  const art = contain(picture, CONTENT, artHeight);
  const saved = vbucksSaved(item);
  const until = departureOf(item, now);
  const wide = art.width > 520;
  const middle = artTop + artHeight / 2;
  const center = PUBLICATION_WIDTH / 2;
  return <Frame brand={brand} theme={theme} tag={bundle ? "Lote destacado" : "Destacado"}>
    <div style={{ position: "absolute", display: "flex", left: 100, top: middle - 330, width: 880, height: 660, backgroundImage: "radial-gradient(circle at center, rgba(64,156,255,.75), rgba(64,156,255,0) 68%)" }} />
    <div style={{ position: "absolute", display: "flex", flexDirection: "column", left: SIDE + 16, top: 146, width: CONTENT, transform: "skewX(-9deg)" }}>
      <div style={{ ...line, fontSize: kicker, lineHeight: 0.95 }}>{bundle ? "Lote" : item.type}</div>
      <div style={{ ...line, fontSize: size, lineHeight: 0.95, color: theme.accent }}>{title}</div>
    </div>
    {/* eslint-disable-next-line @next/next/no-img-element -- Satori dibuja <img>, no next/image. */}
    <img src={picture.src} alt="" width={art.width} height={art.height} style={{ position: "absolute", left: (PUBLICATION_WIDTH - art.width) / 2, top: artTop + (artHeight - art.height) / 2 }} />
    {wide ? <>
      <Watermark left={center - art.width * 0.24} top={middle + art.height * 0.16} size={44} />
      <Watermark left={center + art.width * 0.14} top={middle - art.height * 0.2} size={44} />
      <Watermark left={center + art.width * 0.2} top={middle + art.height * 0.3} size={44} />
    </> : <Watermark left={center} top={middle} size={50} />}
    <div style={{ position: "absolute", display: "flex", alignItems: "flex-end", justifyContent: "space-between", left: SIDE, top: ART_BOTTOM - 170, width: CONTENT, height: 170 }}>
      <div style={{ display: "flex", flexDirection: "column", fontSize: 34, fontWeight: 600, lineHeight: 1.3 }}>
        <span style={{ fontSize: 62, fontWeight: 800, lineHeight: 1.1, textTransform: "uppercase" }}>{saved ? `Ahorra ${formatVbucks(saved)} pavos` : `${formatVbucks(item.finalPriceVbucks)} pavos`}</span>
        {saved > 0 && <span>{formatVbucks(item.regularPriceVbucks)} por separado, {formatVbucks(item.finalPriceVbucks)} en lote</span>}
        {until && <span>Disponible hasta el {until.date}</span>}
      </div>
      <div style={{ display: "flex", alignItems: "flex-end", color: theme.price }}>
        <span style={{ fontSize: 168, lineHeight: 0.85 }}>{formatMxn(item.priceMxn ?? 0)}</span><span style={{ fontSize: 46, marginLeft: 10 }}>MXN</span>
      </div>
    </div>
  </Frame>;
}

const DESIGNS = { shop: ShopDesign, leaving: LeavingDesign, featured: FeaturedDesign };

export async function drawPublication(input: { design: PublicationDesign; items: readonly CatalogItem[]; now: Date; origin: string }): Promise<ArrayBuffer> {
  const { design, items, now, origin } = input;
  const [brand, entries] = await Promise.all([
    loadBrand(),
    Promise.all(items.map(async (item): Promise<Entry> => ({ item, picture: await loadPicture(item.imageUrl ?? "", origin, items.length === 1 ? 1000 : 700) }))),
  ]);
  const Design = DESIGNS[design];
  return new ImageResponse(<Design entries={entries} brand={brand} now={now} />, {
    width: PUBLICATION_WIDTH,
    height: PUBLICATION_HEIGHT,
    fonts: [
      { name: "Barlow", data: new Uint8Array(brand.extraBold).buffer, weight: 800, style: "normal" },
      { name: "Barlow", data: new Uint8Array(brand.semiBold).buffer, weight: 600, style: "normal" },
    ],
  }).arrayBuffer();
}
