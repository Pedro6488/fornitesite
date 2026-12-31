import { ImageResponse } from "next/og";
import type { CatalogItem } from "@/features/catalog/domain/catalog-item";
import { dayLabel, formatMxn, formatVbucks, shortName, vbucksSaved } from "../domain/publication";
import { BOARD_SCOPES, type BoardPage, type BoardScope, type PosterPage } from "../domain/shop-board";
import { drawGrid } from "./board-grid";
import { ContactBar } from "./contact-bar";
import { loadBrand, loadPicture, type Picture } from "./publication-assets";
import { BrandName, INK, LIME, PRICE_NOTE, PUBLICATION_HEIGHT, PUBLICATION_WIDTH, Watermark, contain, fitText, line } from "./publication-parts";
import { mix, rarityBackground, rarityColor } from "./rarity-background";

const EDGE = 20;
const GAP = 14;
const COLUMN = Math.floor((PUBLICATION_WIDTH - EDGE * 2 - GAP * 2) / 3);
const RIGHT = EDGE + COLUMN + GAP;
const RIGHT_WIDTH = PUBLICATION_WIDTH - RIGHT - EDGE;
const CARDS_TOP = 222;
const FOOTER = 92;
const END = PUBLICATION_HEIGHT - FOOTER - 14;
const BOTTOM = 290;
const GOLD = "#ffb13d";

/** Según cuántos objetos hay: tarjetas por renglón junto al render, y cuántas van abajo. */
const LAYOUTS: readonly (readonly [readonly number[], number])[] = [
  [[1], 0], [[1, 1], 0], [[1, 1], 1], [[1, 2], 1], [[1, 2], 2], [[1, 2], 3], [[1, 2, 2], 2], [[1, 2, 2], 3],
];

type Box = Readonly<{ left: number; top: number; width: number; height: number }>;

/** Reparte un renglón en partes iguales. */
function across(count: number, left: number, width: number, top: number, height: number): Box[] {
  const each = (width - GAP * (count - 1)) / count;
  return Array.from({ length: count }, (_, index) => ({ left: Math.round(left + index * (each + GAP)), top: Math.round(top), width: Math.floor(each), height: Math.floor(height) }));
}

function boxes(count: number): { cards: Box[]; end: number } {
  const [rows, bottom] = LAYOUTS[count - 1];
  const end = bottom ? END - BOTTOM - GAP : END;
  // El primer renglón lleva el lote: un poco más alto que los demás.
  const weights = rows.map((_, index) => index ? 1 : 1.2);
  const unit = (end - CARDS_TOP - GAP * (rows.length - 1)) / weights.reduce((sum, value) => sum + value, 0);
  let top = CARDS_TOP;
  const cards = rows.flatMap((columns, index) => {
    const row = across(columns, RIGHT, RIGHT_WIDTH, top, unit * weights[index]);
    top += unit * weights[index] + GAP;
    return row;
  });
  if (bottom) cards.push(...across(bottom, EDGE, PUBLICATION_WIDTH - EDGE * 2, END - BOTTOM, BOTTOM));
  return { cards, end };
}

/** Rayos de luz desde un punto, detrás de todo. */
function rays(x: number, y: number): string {
  const wedges = Array.from({ length: 18 }, (_, index) => {
    const point = (angle: number) => `${Math.round(x + Math.cos(angle) * 1800)},${Math.round(y + Math.sin(angle) * 1800)}`;
    const from = index * (Math.PI / 9);
    return `<polygon points="${x},${y} ${point(from)} ${point(from + Math.PI / 18)}" fill="#fff" fill-opacity=".09"/>`;
  }).join("");
  return `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${PUBLICATION_WIDTH}" height="${PUBLICATION_HEIGHT}">${wedges}</svg>`)}`;
}

const UNTIL = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", day: "2-digit", month: "2-digit" });

function untilLabel(item: CatalogItem): string | null {
  const time = Date.parse(item.availableUntil ?? "");
  return Number.isFinite(time) ? `Hasta ${UNTIL.format(time)}` : null;
}

function Card({ item, picture, box }: { item: CatalogItem; picture: Picture | null; box: Box }) {
  const { left, top, width, height } = box;
  const name = shortName(item.name);
  const wide = width > COLUMN + 100;
  const art = picture ? contain(picture, width - 10, Math.round(height * (item.type === "Atuendo" ? 1.12 : 0.74))) : null;
  const until = untilLabel(item);
  const saved = wide ? vbucksSaved(item) : 0;
  const color = rarityColor(item.rarity);
  return <div style={{ position: "absolute", display: "flex", left, top, width, height, borderRadius: 24, overflow: "hidden", border: `5px solid ${mix(color, "#ffffff", 0.65)}`, boxShadow: "0 10px 0 rgba(0,0,0,.35)", backgroundImage: rarityBackground(item.rarity) }}>
    <div style={{ position: "absolute", display: "flex", left: 0, top: 6, width: width - 10, height: height - 16, alignItems: "flex-start", justifyContent: "center" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Satori dibuja <img>, no next/image. */}
      {picture && art ? <img src={picture.src} alt="" width={art.width} height={art.height} /> : null}
    </div>
    <div style={{ position: "absolute", display: "flex", left: 0, top: 0, padding: "3px 14px 6px", borderBottomRightRadius: 16, background: INK, fontSize: 18, fontWeight: 600, textTransform: "uppercase" }}>{item.type}</div>
    {saved ? <div style={{ position: "absolute", display: "flex", flexDirection: "column", alignItems: "center", right: 12, top: 14, padding: "8px 16px 10px", borderRadius: 14, background: "#ff3d6e", border: "3px solid #fff", transform: "rotate(5deg)", textTransform: "uppercase", lineHeight: 1 }}>
      <div style={{ display: "flex", fontSize: 22 }}>Ahorras</div>
      <div style={{ display: "flex", fontSize: 40 }}>{formatVbucks(saved)}</div>
      <div style={{ display: "flex", fontSize: 18 }}>pavos</div>
    </div> : null}
    <div style={{ position: "absolute", display: "flex", flexDirection: "column", justifyContent: "flex-end", left: 0, bottom: 0, width: width - 10, height: wide ? 150 : 128, padding: "0 10px 8px", backgroundImage: "linear-gradient(180deg, rgba(6,8,18,0), rgba(6,8,18,.95) 62%)" }}>
      <div style={{ ...line, fontFamily: "Lilita", fontWeight: 400, fontSize: fitText(name, width - 60, 2, wide ? [40, 36, 30, 26] : [27, 24, 21, 18]), lineHeight: 1.02, textShadow: "0 3px 0 rgba(0,0,0,.6)" }}>{name}</div>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginTop: 5 }}>
        <div style={{ display: "flex", padding: "0 12px 4px", borderRadius: 10, background: LIME, color: INK, fontSize: wide ? 56 : 42, lineHeight: 1.05, transform: "rotate(-3deg)" }}>{formatMxn(item.priceMxn ?? 0)}</div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", fontSize: wide ? 22 : 17, fontWeight: 600, textTransform: "uppercase", lineHeight: 1.15 }}>
          <div style={{ display: "flex", color: "rgba(255,255,255,.75)" }}>{formatVbucks(item.finalPriceVbucks)} pavos</div>
          {until ? <div style={{ display: "flex", color: GOLD }}>{until}</div> : null}
        </div>
      </div>
    </div>
  </div>;
}

/** Una sección de la tienda en un póster: título arriba, render a la izquierda y tarjetas alrededor. */
async function drawPoster(input: { scope: BoardScope; page: PosterPage; number: number; total: number; now: Date; origin: string }): Promise<ArrayBuffer> {
  const { scope, page, number, total, now, origin } = input;
  const { title, part, parts, items, hero } = page;
  // Una imagen que falla deja su cuadro sin dibujo; no tira todo el póster.
  const load = (item: CatalogItem, box: number, options = {}) => loadPicture(item.imageUrl ?? "", origin, box, options).catch(() => null);
  const [brand, figure, pictures] = await Promise.all([
    loadBrand(),
    load(hero, 1000, { sticker: true }),
    Promise.all(items.map((item) => load(item, 560, { closeUp: item.type === "Atuendo" }))),
  ]);
  const { cards, end } = boxes(items.length);
  const color = rarityColor(hero.rarity);
  const deep = mix(color, INK, 0.45);
  const art = figure ? contain(figure, COLUMN + 46, end - CARDS_TOP + 20) : null;
  const accent = scope === "leaving" ? GOLD : LIME;
  const counter = [parts > 1 ? `Parte ${part} de ${parts}` : null, `${number}/${total}`].filter(Boolean).join(" · ");
  return new ImageResponse(
    <div style={{ position: "relative", display: "flex", width: "100%", height: "100%", color: "#fff", fontFamily: "Barlow", fontWeight: 800, backgroundColor: INK, backgroundImage: `linear-gradient(170deg, ${color} 0%, ${deep} 48%, ${INK} 100%)` }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Satori dibuja <img>, no next/image. */}
      <img src={rays(EDGE + COLUMN / 2, 660)} alt="" width={PUBLICATION_WIDTH} height={PUBLICATION_HEIGHT} style={{ position: "absolute", left: 0, top: 0 }} />
      <div style={{ position: "absolute", display: "flex", left: -320, top: 160, width: 1000, height: 1000, backgroundImage: `radial-gradient(circle at center, ${mix(color, "#ffffff", 0.6)} 0%, ${color}00 60%)` }} />

      <div style={{ position: "absolute", display: "flex", alignItems: "center", justifyContent: "space-between", left: 0, top: 0, width: PUBLICATION_WIDTH, height: 76, padding: `0 ${EDGE}px`, background: "rgba(6,8,18,.85)" }}>
        <BrandName brand={brand} size={36} accent={LIME} />
        <div style={{ ...line, fontSize: 28, fontWeight: 600 }}>{dayLabel(now)} · {counter}</div>
      </div>

      <div style={{ position: "absolute", display: "flex", left: EDGE, top: 88, padding: "2px 22px 5px", borderRadius: 8, background: accent, color: INK, fontSize: 30, textTransform: "uppercase", transform: "rotate(-2deg)" }}>{BOARD_SCOPES[scope].title}</div>
      <div style={{ ...line, position: "absolute", left: EDGE, top: 122, width: PUBLICATION_WIDTH - EDGE * 2, height: 92, alignItems: "center", justifyContent: "center", whiteSpace: "nowrap", overflow: "hidden", fontFamily: "Lilita", fontWeight: 400, fontSize: fitText(title, PUBLICATION_WIDTH - EDGE * 2 - 100, 1, [88, 76, 64, 54, 44]), textShadow: `0 7px 0 ${INK}` }}>{title}</div>

      {figure && art ? <div style={{ position: "absolute", display: "flex", alignItems: "flex-end", justifyContent: "center", left: EDGE - 23, top: CARDS_TOP - 20, width: COLUMN + 46, height: end - CARDS_TOP + 20 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Satori dibuja <img>, no next/image. */}
        <img src={figure.src} alt="" width={art.width} height={art.height} />
      </div> : null}

      {items.map((item, index) => <Card key={item.mainId} item={item} picture={pictures[index]} box={cards[index]} />)}

      <ContactBar height={FOOTER} note={PRICE_NOTE} />
      {[[200, 700], [720, 470], [720, 1130]].map(([left, top]) => <Watermark key={top} left={left} top={top} size={44} />)}
    </div>,
    {
      width: PUBLICATION_WIDTH,
      height: PUBLICATION_HEIGHT,
      fonts: [
        { name: "Barlow", data: new Uint8Array(brand.extraBold).buffer, weight: 800, style: "normal" },
        { name: "Barlow", data: new Uint8Array(brand.semiBold).buffer, weight: 600, style: "normal" },
        { name: "Lilita", data: new Uint8Array(brand.lilita).buffer, weight: 400, style: "normal" },
      ],
    },
  ).arrayBuffer();
}

export function drawBoard(input: { scope: BoardScope; page: BoardPage; number: number; total: number; now: Date; origin: string }): Promise<ArrayBuffer> {
  const { page } = input;
  return page.layout === "grid" ? drawGrid({ ...input, page: page.rows }) : drawPoster({ ...input, page: page.poster });
}
