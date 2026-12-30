import { formatMxn, shortName } from "../domain/publication";
import { BrandName, INK, LIME, PRICE_NOTE, PUBLICATION_HEIGHT, PUBLICATION_WIDTH, Watermark, contain, fitText, line, rowsOf, type Entry, type StyleProps } from "./publication-parts";
import { rarityBackground } from "./rarity-background";

export type OfferCopy = Readonly<{ title: string; promo: string; until: string }>;

const CYAN = "#2fe6ff";
const PURPLE = "#b44bff";
const SIDE = 40;
const GAP = 22;

function OfferCard({ entry, width, height }: { entry: Entry; width: number; height: number }) {
  const { item, picture } = entry;
  const name = shortName(item.name);
  const wide = width > 600;
  const short = height < 500;
  const price = Math.min(wide ? 170 : 130, width * 0.3, height * (short ? 0.22 : 0.3));
  const label = Math.round(price + (wide ? 120 : short ? 72 : 100));
  const art = contain(picture, width - 30, height - label - 16);
  return <div style={{ position: "relative", display: "flex", flexDirection: "column", width, height, borderRadius: 26, overflow: "hidden", border: `5px solid ${CYAN}`, boxShadow: `0 0 28px ${CYAN}`, backgroundImage: rarityBackground(item.rarity) }}>
    <div style={{ display: "flex", width: width - 10, height: height - label - 10, alignItems: "center", justifyContent: "center" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Satori dibuja <img>, no next/image. */}
      <img src={picture.src} alt="" width={art.width} height={art.height} />
    </div>
    <Watermark left={width / 2} top={(height - label) * 0.6} size={Math.min(50, width * 0.11)} />
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: width - 10, height: label, background: "rgba(8,10,26,.92)" }}>
      <div style={{ ...line, justifyContent: "center", textAlign: "center", width: width - 36, fontSize: fitText(name, width - 40, short ? 1 : 2, short ? [38, 34, 30, 26, 22] : [46, 40, 34, 29, 25]), lineHeight: 1 }}>{name}</div>
      <div style={{ display: "flex", alignItems: "flex-end", color: LIME, lineHeight: 1 }}>
        <span style={{ fontSize: price }}>{formatMxn(item.priceMxn ?? 0)}</span>
        <span style={{ fontSize: price * 0.34, marginLeft: 8, marginBottom: price * 0.1 }}>MXN</span>
      </div>
    </div>
  </div>;
}

/** Cartel de promoción: luces de neón, el título que escribe la tienda y el precio en grande. */
export function OfferStyle({ entries, brand, offer }: StyleProps & { offer: OfferCopy }) {
  const rows = rowsOf(entries);
  const titleSize = fitText(offer.title, 960, 1, [190, 170, 150, 130, 112, 96, 80, 68]);
  const promoSize = fitText(offer.promo, 900, 1, [80, 68, 58, 50, 42, 36]);
  const head = 70 + titleSize + (offer.promo ? promoSize + 40 : 0) + 30;
  const foot = 190 + (offer.until ? 56 : 0);
  const height = Math.floor((PUBLICATION_HEIGHT - head - foot - GAP * (rows.length - 1)) / rows.length);
  return <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", width: "100%", height: "100%", overflow: "hidden", color: "#fff", fontFamily: "Barlow", fontWeight: 800, backgroundColor: "#090c19", backgroundImage: "linear-gradient(180deg, #2a1470 0%, #0b1022 55%, #16204a 100%)" }}>
    {/* Reflectores y franjas de luz. */}
    {[-260, 620].map((left) => <div key={left} style={{ position: "absolute", display: "flex", left, top: -300, width: 720, height: 720, backgroundImage: "radial-gradient(circle at center, rgba(120,190,255,.75), rgba(120,190,255,0) 62%)" }} />)}
    {[[-220, 320, PURPLE], [860, 250, LIME], [-260, 1150, LIME], [840, 1080, PURPLE]].map(([left, top, color]) => <div key={`${left}${top}`} style={{ position: "absolute", display: "flex", left: left as number, top: top as number, width: 460, height: 14, background: color as string, boxShadow: `0 0 34px ${color}`, transform: "rotate(-38deg)" }} />)}
    <div style={{ display: "flex", marginTop: 18, height: 52, alignItems: "center" }}><BrandName brand={brand} size={32} accent={LIME} /></div>
    <div style={{ ...line, height: titleSize, alignItems: "center", fontSize: titleSize, lineHeight: 1, textShadow: `0 0 30px ${PURPLE}, 0 8px 0 ${INK}`, transform: "skewX(-7deg)" }}>{offer.title}</div>
    {offer.promo ? <div style={{ ...line, marginTop: 14, padding: "6px 44px", background: LIME, color: INK, fontSize: promoSize, lineHeight: 1.1, boxShadow: `0 0 34px ${LIME}`, transform: "skewX(-10deg)" }}>{offer.promo}</div> : null}
    <div style={{ position: "absolute", display: "flex", flexDirection: "column", left: 0, top: head, width: PUBLICATION_WIDTH }}>
      {rows.map((row, position) => {
        const width = Math.min(rows.length === 1 && row.length === 1 ? 760 : 520, Math.floor((PUBLICATION_WIDTH - SIDE * 2 - GAP * (row.length - 1)) / row.length));
        return <div key={position} style={{ display: "flex", justifyContent: "center", gap: GAP, marginTop: position ? GAP : 0 }}>
          {row.map((entry) => <OfferCard key={entry.item.mainId} entry={entry} width={width} height={height} />)}
        </div>;
      })}
    </div>
    <div style={{ position: "absolute", display: "flex", flexDirection: "column", alignItems: "center", left: 0, bottom: 14, width: PUBLICATION_WIDTH }}>
      {offer.until ? <div style={{ display: "flex", height: 56, alignItems: "center", fontSize: 40, fontWeight: 600 }}>{offer.until}</div> : null}
      <div style={{ display: "flex", alignItems: "center", padding: "4px 46px", border: `4px solid ${LIME}`, borderRadius: 16, boxShadow: `0 0 26px ${LIME}`, background: INK, fontSize: 62, lineHeight: 1.15 }}><span>Solo en</span><span style={{ color: LIME, marginLeft: 16 }}>SigfriedLootBox</span></div>
      <div style={{ display: "flex", marginTop: 16, fontSize: 40, color: CYAN, textTransform: "uppercase" }}>¡Aprovecha ahora!</div>
      <div style={{ display: "flex", fontSize: 24, fontWeight: 600 }}>sigfriedlootbox.com · {PRICE_NOTE}</div>
    </div>
  </div>;
}
