import { formatMxn, shortName, type PublicationDesign } from "../domain/publication";
import { BrandName, CONTENT, INK, PRICE_NOTE, PUBLICATION_HEIGHT, SIDE, Watermark, contain, featuredTitle, fitText, headlineOf, rowsOf, savingOf, type Entry, type StyleProps } from "./publication-parts";

const TOP = 272;
const BOTTOM = PUBLICATION_HEIGHT - 100;
const PAPER: Record<Exclude<PublicationDesign, "offer">, { background: string; badge: string }> = {
  shop: { background: "#d6ff45", badge: "#6a1bff" },
  leaving: { background: "#ffc22e", badge: "#e5172f" },
  featured: { background: "#8fd3ff", badge: "#ff2f7d" },
};
const TILT = [-4, 3, -2, 4, -3, 2];

function Sticker({ entry, width, height, index, alone, badge }: { entry: Entry; width: number; height: number; index: number; alone: boolean; badge: string }) {
  const { item, picture } = entry;
  const name = shortName(item.name);
  const nameSize = alone ? fitText(name, 620, 2, [74, 62, 52, 44]) : fitText(name, (width - 40) * 0.86, 2, [42, 37, 33, 29, 26, 23]);
  const labelHeight = alone ? 150 : 78;
  const art = contain(picture, width + (alone ? 0 : 6), height - labelHeight);
  const priceSize = alone ? 132 : 70;
  return <div style={{ position: "relative", display: "flex", width, height }}>
    {/* eslint-disable-next-line @next/next/no-img-element -- Satori dibuja <img>, no next/image. */}
    <img src={picture.src} alt="" width={art.width} height={art.height} style={{ position: "absolute", left: (width - art.width) / 2, top: (height - labelHeight - art.height) / 2, transform: `rotate(${alone ? 2 : TILT[index % TILT.length]}deg)` }} />
    <Watermark left={width / 2} top={(height - labelHeight) * 0.5} size={alone ? 56 : Math.min(48, width * 0.11)} />
    <div style={{ position: "absolute", display: "flex", right: alone ? 20 : 2, bottom: labelHeight + (alone ? 30 : 4), padding: alone ? "6px 34px 14px" : "2px 16px 7px", borderRadius: 999, background: badge, color: "#fff", fontSize: priceSize, lineHeight: 1.05, transform: "rotate(-5deg)" }}>{formatMxn(item.priceMxn ?? 0)}</div>
    <div style={{ position: "absolute", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", left: 0, bottom: 0, width, height: labelHeight, textAlign: "center" }}>
      <div style={{ display: "flex", justifyContent: "center", textAlign: "center", width: width - 10, fontSize: nameSize, lineHeight: 1 }}>{name}</div>
      {alone && <div style={{ display: "flex", marginTop: 10, fontFamily: "Barlow", fontWeight: 800, fontSize: 42 }}>{savingOf(item)}</div>}
    </div>
  </div>;
}

/** Calcomanías con borde blanco sobre un color plano. */
export function StickersStyle({ design, entries, brand, now }: StyleProps) {
  const paper = PAPER[design === "offer" ? "shop" : design];
  const { first, second, detail } = headlineOf({ design, entries, now });
  // En «Destacado» el nombre ya va abajo, junto al precio.
  const title = design === "featured" ? `¡${featuredTitle(entries[0].item)}!` : `¡${first} ${second}!`;
  const size = fitText(title, CONTENT * 0.84, 1, [148, 132, 118, 104, 92, 80, 70]);
  const rows = rowsOf(entries);
  const gap = 20;
  const height = (BOTTOM - TOP - gap * (rows.length - 1)) / rows.length;
  let index = 0;
  return <div style={{ position: "relative", display: "flex", width: "100%", height: "100%", overflow: "hidden", background: paper.background, color: INK, fontFamily: "Lilita" }}>
    <div style={{ position: "absolute", display: "flex", alignItems: "center", justifyContent: "space-between", left: SIDE, top: 34, width: CONTENT }}>
      <BrandName brand={brand} size={40} accent={INK} />
      <div style={{ display: "flex", fontFamily: "Barlow", fontWeight: 800, fontSize: 34 }}>{detail}</div>
    </div>
    <div style={{ position: "absolute", display: "flex", alignItems: "center", justifyContent: "center", left: 0, top: 108, width: "100%", height: 160, fontSize: size, lineHeight: 1 }}>{title}</div>
    <div style={{ position: "absolute", display: "flex", flexDirection: "column", justifyContent: "space-between", left: 30, top: TOP, width: 1020, height: BOTTOM - TOP }}>
      {rows.map((row, position) => <div key={position} style={{ display: "flex", justifyContent: "space-between" }}>
        {row.map((entry) => <Sticker key={entry.item.mainId} entry={entry} width={(1020 - gap * (row.length - 1)) / row.length} height={height} index={index++} alone={entries.length === 1} badge={paper.badge} />)}
      </div>)}
    </div>
    <div style={{ position: "absolute", display: "flex", alignItems: "center", justifyContent: "space-between", left: 0, bottom: 0, width: "100%", height: 88, padding: `0 ${SIDE}px`, background: INK, color: "#fff" }}>
      <div style={{ display: "flex", fontSize: 40 }}>sigfriedlootbox.com</div>
      <div style={{ display: "flex", fontFamily: "Barlow", fontSize: 28, fontWeight: 600, lineHeight: 1.2, justifyContent: "flex-end", textAlign: "right" }}>{PRICE_NOTE}</div>
    </div>
  </div>;
}
