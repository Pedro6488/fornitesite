import { formatMxn, shortName } from "../domain/publication";
import { BrandName, INK, PRICE_NOTE, LIME, PUBLICATION_HEIGHT, PUBLICATION_WIDTH, Watermark, contain, featuredTitle, fitText, headlineOf, line, rowsOf, savingOf, type Entry, type StyleProps } from "./publication-parts";

const TOP = 236;
const FOOTER = 92;
/** [claro, oscuro]: el claro va detrás del personaje. */
const COLORS = [["#ff8a3c", "#e0400f"], ["#4f9bff", "#1746d1"], ["#b06bff", "#6419c9"], ["#22cf9b", "#037a5c"], ["#ff6aa6", "#cf1462"], ["#ffc83d", "#e08600"]] as const;
const HOT = [["#ff5d5d", "#c4122f"], ["#ff9a3c", "#e0510f"], ["#e0518f", "#8e1450"], ["#ffbd3d", "#d97300"], ["#b455c9", "#651579"], ["#ff7a59", "#c9301a"]] as const;

function Tile({ entry, width, height, colors, alone }: { entry: Entry; width: number; height: number; colors: readonly [string, string]; alone: boolean }) {
  const { item, picture } = entry;
  const labelHeight = alone ? 250 : 150;
  const artHeight = height - labelHeight;
  // Un personaje de pie se acerca: los pies quedan detrás del nombre.
  const standing = picture.height / picture.width > 1.35;
  const art = standing
    ? contain(picture, width * (alone ? 1 : 1.55), artHeight * (alone ? 1.2 : 1.4))
    : contain(picture, width - 24, artHeight - 24);
  const top = standing ? 16 : Math.max(12, (artHeight - art.height) / 2);
  const price = formatMxn(item.priceMxn ?? 0);
  const priceSize = alone ? 190 : 82;
  const name = shortName(item.name);
  return <div style={{ position: "relative", display: "flex", width, height, overflow: "hidden", backgroundImage: `radial-gradient(circle at 50% 35%, ${colors[0]} 0%, ${colors[1]} 78%)` }}>
    {/* eslint-disable-next-line @next/next/no-img-element -- Satori dibuja <img>, no next/image. */}
    <img src={picture.src} alt="" width={art.width} height={art.height} style={{ position: "absolute", left: (width - art.width) / 2, top }} />
    <Watermark left={width / 2} top={artHeight * 0.6} size={Math.min(56, width * 0.115)} />
    <div style={{ position: "absolute", display: "flex", flexDirection: "column", justifyContent: "flex-end", left: 0, bottom: 0, width, height: labelHeight + 130, padding: alone ? "0 56px 34px" : "0 20px 14px", backgroundImage: "linear-gradient(180deg, rgba(6,8,18,0) 0%, rgba(6,8,18,.14) 16%, rgba(6,8,18,.5) 36%, rgba(6,8,18,.84) 60%, rgba(6,8,18,.94) 100%)" }}>
      {alone
        ? <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column", width: 480 }}>
            <div style={{ ...line, fontSize: fitText(name, 480, 2, [72, 62, 52, 44]), lineHeight: 1 }}>{name}</div>
            <div style={{ display: "flex", marginTop: 10, fontSize: 40, fontWeight: 600 }}>{savingOf(item)}</div>
          </div>
          <div style={{ display: "flex", fontSize: priceSize, lineHeight: 0.9, color: LIME }}>{price}</div>
        </div>
        : <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ ...line, width: width - 40, fontSize: fitText(name, width - 44, 2, [42, 37, 33, 29]), lineHeight: 1 }}>{name}</div>
          <div style={{ display: "flex", fontSize: priceSize, lineHeight: 1, color: LIME }}>{price}</div>
        </div>}
    </div>
  </div>;
}

/** Cuadros de color de orilla a orilla, con cada personaje de cerca. */
export function MosaicStyle({ design, entries, brand, now }: StyleProps) {
  const { first, second, detail } = headlineOf({ design, entries, now });
  const title = design === "featured" ? featuredTitle(entries[0].item) : `${first} ${second}`;
  const rows = rowsOf(entries);
  const height = (PUBLICATION_HEIGHT - TOP - FOOTER) / rows.length;
  const palette = design === "leaving" ? HOT : COLORS;
  const size = fitText(title, 968, 1, [150, 136, 122, 108, 96, 84, 74, 64, 56, 48]);
  let index = 0;
  return <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: INK, color: "#fff", fontFamily: "Barlow", fontWeight: 800 }}>
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: TOP, padding: "26px 56px 20px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <BrandName brand={brand} size={34} accent={LIME} />
        <div style={{ display: "flex", fontSize: 32, fontWeight: 600 }}>{detail}</div>
      </div>
      <div style={{ ...line, height: 134, alignItems: "center", fontSize: size, lineHeight: 1, color: design === "leaving" ? "#ffb13d" : LIME }}>{title}</div>
    </div>
    {rows.map((row, position) => <div key={position} style={{ display: "flex", height }}>
      {row.map((entry) => <Tile key={entry.item.mainId} entry={entry} width={PUBLICATION_WIDTH / row.length} height={height} colors={palette[index++ % palette.length]} alone={entries.length === 1} />)}
    </div>)}
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: FOOTER, padding: "0 40px" }}>
      <div style={{ display: "flex", fontSize: 44, color: LIME }}>sigfriedlootbox.com</div>
      <div style={{ display: "flex", fontSize: 28, fontWeight: 600, lineHeight: 1.2, justifyContent: "flex-end", textAlign: "right" }}>{PRICE_NOTE}</div>
    </div>
  </div>;
}
