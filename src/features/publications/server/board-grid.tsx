import { ImageResponse } from "next/og";
import type { CatalogItem } from "@/features/catalog/domain/catalog-item";
import { dayLabel, formatMxn, shortName } from "../domain/publication";
import { BOARD_COLUMNS, BOARD_SCOPES, type BoardScope, type GridPage } from "../domain/shop-board";
import { loadBrand, loadPicture, type Picture } from "./publication-assets";
import { BrandName, INK, LIME, PRICE_NOTE, PUBLICATION_HEIGHT, PUBLICATION_WIDTH, Watermark, contain, fitText, line } from "./publication-parts";
import { rarityBackground } from "./rarity-background";

const SIDE = 30;
const GAP = 8;
const TILE = Math.floor((PUBLICATION_WIDTH - SIDE * 2 - GAP * (BOARD_COLUMNS - 1)) / BOARD_COLUMNS);
const ART = 154;
const PRICE = 52;
const HEADING = 40;

function Card({ item, picture }: { item: CatalogItem; picture: Picture | null }) {
  const name = shortName(item.name);
  const art = picture ? contain(picture, TILE - 10, ART - 8) : null;
  return <div style={{ display: "flex", flexDirection: "column", width: TILE, height: ART + PRICE + 20, marginRight: GAP, borderRadius: 12, overflow: "hidden", border: "2px solid rgba(255,255,255,.18)", backgroundImage: rarityBackground(item.rarity) }}>
    <div style={{ position: "relative", display: "flex", width: TILE, height: ART, alignItems: "center", justifyContent: "center" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Satori dibuja <img>, no next/image. */}
      {picture && art ? <img src={picture.src} alt="" width={art.width} height={art.height} /> : null}
      <div style={{ position: "absolute", display: "flex", flexDirection: "column", justifyContent: "flex-end", left: 0, bottom: 0, width: TILE, height: 70, padding: "0 6px 4px", backgroundImage: "linear-gradient(180deg, rgba(6,8,18,0), rgba(6,8,18,.9))" }}>
        <div style={{ ...line, justifyContent: "center", textAlign: "center", fontSize: fitText(name, TILE - 16, 2, [24, 21, 18, 16]), lineHeight: 1 }}>{name}</div>
      </div>
    </div>
    <div style={{ display: "flex", height: PRICE + 16, alignItems: "center", justifyContent: "center", background: INK, color: LIME, fontSize: 46 }}>{formatMxn(item.priceMxn ?? 0)}</div>
  </div>;
}

/** Una página de la tienda en cuadrícula, con los fondos del sitio. */
export async function drawGrid(input: { scope: BoardScope; page: GridPage; number: number; total: number; now: Date; origin: string }): Promise<ArrayBuffer> {
  const { scope, page, number, total, now, origin } = input;
  const items = page.flat().flatMap((group) => group.items);
  const [brand, pictures] = await Promise.all([
    loadBrand(),
    // Una imagen que falla deja su cuadro sin dibujo; no tira toda la página.
    Promise.all(items.map((item) => loadPicture(item.imageUrl ?? "", origin, 220).catch(() => null))),
  ]);
  const picture = new Map(items.map((item, index) => [item.mainId, pictures[index]]));
  const title = BOARD_SCOPES[scope].title;
  return new ImageResponse(
    <div style={{ position: "relative", display: "flex", flexDirection: "column", width: "100%", height: "100%", color: "#fff", fontFamily: "Barlow", fontWeight: 800, backgroundColor: "#090c19", backgroundImage: "linear-gradient(180deg, #16204a 0%, #090c19 60%)" }}>
      <div style={{ position: "absolute", display: "flex", left: -300, top: -420, width: 1100, height: 900, backgroundImage: "radial-gradient(circle at center, rgba(76,100,255,.55), rgba(76,100,255,0) 65%)" }} />
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", height: 180, padding: `0 ${SIDE}px` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <BrandName brand={brand} size={34} accent={LIME} />
          <div style={{ display: "flex", fontSize: 30, fontWeight: 600 }}>{dayLabel(now)}</div>
        </div>
        <div style={{ ...line, marginTop: 6, fontSize: 96, lineHeight: 1, color: scope === "leaving" ? "#ffb13d" : LIME, transform: "skewX(-6deg)" }}>{title}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", height: PUBLICATION_HEIGHT - 180 - 74, padding: `0 0 0 ${SIDE}px` }}>
        {page.map((row, position) => <div key={position} style={{ display: "flex", height: HEADING + ART + PRICE + 20 + 6 }}>
          {row.map((group) => {
            const width = group.items.length * (TILE + GAP);
            return <div key={group.title} style={{ display: "flex", flexDirection: "column", width }}>
              <div style={{ ...line, height: HEADING, alignItems: "center", width: width - GAP, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis", fontSize: fitText(group.title, width - GAP, 1, [30, 26, 22, 18]) }}>{group.title}</div>
              <div style={{ display: "flex" }}>{group.items.map((item) => <Card key={item.mainId} item={item} picture={picture.get(item.mainId) ?? null} />)}</div>
            </div>;
          })}
        </div>)}
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: 74, padding: `0 ${SIDE}px` }}>
        <div style={{ display: "flex", fontSize: 42, color: LIME }}>sigfriedlootbox.com</div>
        <div style={{ display: "flex", fontSize: 26, fontWeight: 600 }}>{PRICE_NOTE} · {number} de {total}</div>
      </div>
      {[[270, 470], [810, 760], [270, 1060]].map(([left, top]) => <Watermark key={top} left={left} top={top} size={50} />)}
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
