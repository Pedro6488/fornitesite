import { ImageResponse } from "next/og";
import type { CatalogItem } from "@/features/catalog/domain/catalog-item";
import { dayLabel, formatMxn, formatVbucks, shortName } from "../domain/publication";
import { BOARD_SCOPES, type BoardPage, type BoardScope, type PosterPage } from "../domain/shop-board";
import { drawGrid } from "./board-grid";
import { loadBrand, loadPicture, type Picture } from "./publication-assets";
import { BrandName, INK, LIME, PRICE_NOTE, PUBLICATION_HEIGHT, PUBLICATION_WIDTH, Watermark, contain, fitText, line } from "./publication-parts";
import { mix, rarityBackground, rarityColor } from "./rarity-background";

const EDGE = 24;
const GAP = 12;
const COLUMN = Math.floor((PUBLICATION_WIDTH - EDGE * 2 - GAP * 2) / 3);
const RIGHT = EDGE + COLUMN + GAP;
const RIGHT_WIDTH = PUBLICATION_WIDTH - RIGHT - EDGE;
const CARDS_TOP = 100;
const FOOTER = 58;
const END = PUBLICATION_HEIGHT - FOOTER;
const BOTTOM = 318;
const HERO_TOP = 374;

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

const UNTIL = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", day: "2-digit", month: "2-digit" });

function untilLabel(item: CatalogItem): string | null {
  const time = Date.parse(item.availableUntil ?? "");
  return Number.isFinite(time) ? `Hasta el ${UNTIL.format(time)}` : null;
}

function Card({ item, picture, box }: { item: CatalogItem; picture: Picture | null; box: Box }) {
  const { left, top, width, height } = box;
  const name = shortName(item.name);
  const wide = width > COLUMN + 100;
  const art = picture ? contain(picture, width - 8, Math.round(height * (item.type === "Atuendo" ? 1.12 : 0.76))) : null;
  const until = untilLabel(item);
  return <div style={{ position: "absolute", display: "flex", left, top, width, height, borderRadius: 20, overflow: "hidden", border: "3px solid rgba(255,255,255,.3)", backgroundImage: rarityBackground(item.rarity) }}>
    <div style={{ position: "absolute", display: "flex", left: 0, top: 8, width: width - 6, height: height - 14, alignItems: "flex-start", justifyContent: "center" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Satori dibuja <img>, no next/image. */}
      {picture && art ? <img src={picture.src} alt="" width={art.width} height={art.height} /> : null}
    </div>
    <div style={{ position: "absolute", display: "flex", left: 10, top: 10, padding: "3px 12px 5px", borderRadius: 20, background: "rgba(6,8,18,.7)", fontSize: 19, fontWeight: 600, textTransform: "uppercase" }}>{item.type}</div>
    <div style={{ position: "absolute", display: "flex", flexDirection: "column", justifyContent: "flex-end", left: 0, bottom: 0, width: width - 6, height: wide ? 150 : 124, padding: "0 12px 8px", backgroundImage: "linear-gradient(180deg, rgba(6,8,18,0), rgba(6,8,18,.92) 68%)" }}>
      <div style={{ ...line, fontSize: fitText(name, width - 30, 2, wide ? [44, 38, 32, 28] : [30, 26, 22, 19]), lineHeight: 1 }}>{name}</div>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginTop: 2 }}>
        <div style={{ display: "flex", fontSize: wide ? 62 : 46, lineHeight: 1, color: LIME }}>{formatMxn(item.priceMxn ?? 0)}</div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", paddingBottom: 3, fontSize: wide ? 22 : 17, fontWeight: 600, textTransform: "uppercase", lineHeight: 1.15 }}>
          <div style={{ display: "flex", color: "rgba(255,255,255,.75)" }}>{formatVbucks(item.finalPriceVbucks)} pavos</div>
          {until ? <div style={{ display: "flex" }}>{until}</div> : null}
        </div>
      </div>
    </div>
  </div>;
}

/** Una sección de la tienda en un póster: título y render a la izquierda, tarjetas alrededor. */
async function drawPoster(input: { scope: BoardScope; page: PosterPage; number: number; total: number; now: Date; origin: string }): Promise<ArrayBuffer> {
  const { scope, page, number, total, now, origin } = input;
  const { title, part, parts, items, hero } = page;
  // Una imagen que falla deja su cuadro sin dibujo; no tira todo el póster.
  const load = (item: CatalogItem, box: number, closeUp = false) => loadPicture(item.imageUrl ?? "", origin, box, { closeUp }).catch(() => null);
  const [brand, figure, pictures] = await Promise.all([
    loadBrand(),
    load(hero, 1000),
    Promise.all(items.map((item) => load(item, 560, item.type === "Atuendo"))),
  ]);
  const { cards, end } = boxes(items.length);
  const color = rarityColor(hero.rarity);
  const deep = mix(color, INK, 0.3);
  const art = figure ? contain(figure, COLUMN + 30, end - HERO_TOP) : null;
  const label = BOARD_SCOPES[scope].title;
  return new ImageResponse(
    <div style={{ position: "relative", display: "flex", width: "100%", height: "100%", color: "#fff", fontFamily: "Barlow", fontWeight: 800, backgroundColor: INK, backgroundImage: `linear-gradient(165deg, ${mix(color, INK, 0.8)} 0%, ${deep} 50%, ${INK} 100%)` }}>
      <div style={{ position: "absolute", display: "flex", left: -330, top: 300, width: 1000, height: 1000, backgroundImage: `radial-gradient(circle at center, ${mix(color, "#ffffff", 0.8)} 0%, ${deep}00 62%)` }} />

      <div style={{ position: "absolute", display: "flex", left: EDGE, top: 20 }}><BrandName brand={brand} size={32} accent={LIME} /></div>
      <div style={{ position: "absolute", display: "flex", alignItems: "center", justifyContent: "space-between", left: RIGHT, top: EDGE, width: RIGHT_WIDTH, height: 62, padding: "0 22px", borderRadius: 31, background: "rgba(6,8,18,.8)", border: "2px solid rgba(255,255,255,.2)" }}>
        <div style={{ display: "flex", fontSize: 34, color: LIME }}>sigfriedlootbox.com</div>
        <div style={{ ...line, fontSize: 26, fontWeight: 600 }}>{dayLabel(now)}</div>
      </div>

      <div style={{ position: "absolute", display: "flex", flexDirection: "column", left: EDGE, top: 100, width: COLUMN }}>
        <div style={{ display: "flex", alignSelf: "flex-start", padding: "3px 14px 5px", background: scope === "leaving" ? "#ffb13d" : LIME, color: INK, fontSize: 30, textTransform: "uppercase", transform: "skewX(-6deg)" }}>{label}</div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", marginTop: 8, height: 168, padding: "0 16px", borderRadius: 14, background: "rgba(255,255,255,.95)", color: deep, transform: "skewX(-6deg)" }}>
          <div style={{ ...line, fontSize: fitText(title, COLUMN - 44, 2, [76, 66, 56, 48, 40, 32]), lineHeight: 0.95 }}>{title}</div>
        </div>
        {parts > 1 ? <div style={{ display: "flex", marginTop: 8, fontSize: 26, fontWeight: 600, textTransform: "uppercase" }}>Parte {part} de {parts}</div> : null}
      </div>

      {figure && art ? <div style={{ position: "absolute", display: "flex", alignItems: "flex-end", justifyContent: "center", left: EDGE - 15, top: HERO_TOP, width: COLUMN + 30, height: end - HERO_TOP }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Satori dibuja <img>, no next/image. */}
        <img src={figure.src} alt="" width={art.width} height={art.height} />
      </div> : null}

      {items.map((item, index) => <Card key={item.mainId} item={item} picture={pictures[index]} box={cards[index]} />)}

      <div style={{ position: "absolute", display: "flex", alignItems: "center", justifyContent: "space-between", left: EDGE, top: END, width: PUBLICATION_WIDTH - EDGE * 2, height: FOOTER, fontSize: 24, fontWeight: 600 }}>
        <div style={{ display: "flex" }}>{PRICE_NOTE}</div>
        <div style={{ display: "flex" }}>{number} de {total}</div>
      </div>
      {[[200, 700], [720, 430], [720, 1130]].map(([left, top]) => <Watermark key={top} left={left} top={top} size={46} />)}
    </div>,
    {
      width: PUBLICATION_WIDTH,
      height: PUBLICATION_HEIGHT,
      fonts: [
        { name: "Barlow", data: new Uint8Array(brand.extraBold).buffer, weight: 800, style: "normal" },
        { name: "Barlow", data: new Uint8Array(brand.semiBold).buffer, weight: 600, style: "normal" },
      ],
    },
  ).arrayBuffer();
}

export function drawBoard(input: { scope: BoardScope; page: BoardPage; number: number; total: number; now: Date; origin: string }): Promise<ArrayBuffer> {
  const { page } = input;
  return page.layout === "grid" ? drawGrid({ ...input, page: page.rows }) : drawPoster({ ...input, page: page.poster });
}
