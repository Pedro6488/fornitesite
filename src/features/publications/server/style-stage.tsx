import { formatMxn, shortName, type PublicationDesign } from "../domain/publication";
import { BrandName, CONTENT, PRICE_NOTE, PUBLICATION_WIDTH, SIDE, Watermark, contain, fitText, headlineOf, line, savingOf, type StyleProps } from "./publication-parts";

const FLOOR = 1010;
const SKY: Record<PublicationDesign, string> = {
  shop: "linear-gradient(180deg, #ff9a4d 0%, #f2436b 38%, #8a1f8f 72%, #2b0d55 100%)",
  leaving: "linear-gradient(180deg, #ffb13d 0%, #f2502b 36%, #a3122e 70%, #3a0620 100%)",
  featured: "linear-gradient(180deg, #3fe0d0 0%, #1f8fe0 40%, #2b3fb8 72%, #130f4d 100%)",
  offer: "linear-gradient(180deg, #7b3bff 0%, #3a1a9e 45%, #16204a 75%, #090c19 100%)",
};

/** Todos juntos de pie sobre un escenario, delante del título. */
export function StageStyle({ design, entries, brand, now }: StyleProps) {
  const headline = headlineOf({ design, entries, now });
  // Un nombre largo no luce en grande: va completo junto al precio.
  const long = design === "featured" && fitText(headline.second, CONTENT, 1, [145, 1]) === 1;
  const { first, second, detail } = long ? { ...headline, second: "destacado" } : headline;
  const count = entries.length;
  const column = CONTENT / count;
  const alone = count === 1;
  // La Ñ y las vocales con acento necesitan aire arriba.
  const accent = /[ñáéíóú]/i.test(second) ? 0.14 : 0;
  const size = fitText(second, CONTENT, 1, accent ? [240, 215, 190, 165, 145, 125] : [270, 240, 215, 190, 165, 145, 125]);
  const firstSize = Math.min(104, size * 0.5);
  const titleBottom = 136 + firstSize * 0.95 + size * (0.86 + accent);
  const artTop = titleBottom - size * (!alone ? 0.22 : entries[0].item.type === "Lote" ? 0 : 0.42);
  return <div style={{ position: "relative", display: "flex", width: "100%", height: "100%", overflow: "hidden", color: "#fff", fontFamily: "Barlow", fontWeight: 800, backgroundImage: SKY[design] }}>
    <div style={{ position: "absolute", display: "flex", left: 40, top: 300, width: 1000, height: 800, backgroundImage: "radial-gradient(circle at center, rgba(255,255,255,.42), rgba(255,255,255,0) 66%)" }} />
    <div style={{ position: "absolute", display: "flex", alignItems: "center", justifyContent: "space-between", left: SIDE, top: 36, width: CONTENT }}>
      <BrandName brand={brand} size={38} accent="#fff" />
      <div style={{ display: "flex", fontSize: 34 }}>{detail}</div>
    </div>
    <div style={{ position: "absolute", display: "flex", flexDirection: "column", alignItems: "center", left: 0, top: 130, width: PUBLICATION_WIDTH }}>
      <div style={{ ...line, fontSize: firstSize, lineHeight: 0.95 }}>{first}</div>
      <div style={{ ...line, marginTop: size * accent, fontSize: size, lineHeight: 0.86 }}>{second}</div>
    </div>
    <div style={{ position: "absolute", display: "flex", left: -160, top: FLOOR - 70, width: PUBLICATION_WIDTH + 320, height: 620, borderRadius: "50%", background: "#120a2e" }} />
    {entries.map((entry, index) => {
      // Se enciman un poco entre ellos, como en una foto de grupo.
      const art = contain(entry.picture, alone ? CONTENT : column * (count > 4 ? 1.65 : 1.4), FLOOR - artTop);
      const center = SIDE + column * (index + 0.5);
      const left = Math.max(8, Math.min(PUBLICATION_WIDTH - 8 - art.width, center - art.width / 2));
      // eslint-disable-next-line @next/next/no-img-element -- Satori dibuja <img>, no next/image.
      return <img key={entry.item.mainId} src={entry.picture.src} alt="" width={art.width} height={art.height} style={{ position: "absolute", left, top: FLOOR - art.height }} />;
    })}
    {(alone ? [0.5] : count < 4 ? [0.25, 0.75] : [0.18, 0.5, 0.82]).map((at, index) => <Watermark key={at} left={PUBLICATION_WIDTH * at} top={index % 2 ? 850 : 720} size={52} />)}
    {alone
      ? <div style={{ position: "absolute", display: "flex", alignItems: "center", justifyContent: "space-between", left: SIDE, top: FLOOR + 14, width: CONTENT, height: 220 }}>
        <div style={{ display: "flex", flexDirection: "column", width: 500 }}>
          <div style={{ ...line, fontSize: fitText(shortName(entries[0].item.name), 500, 2, [68, 58, 50, 42]), lineHeight: 1 }}>{shortName(entries[0].item.name)}</div>
          <div style={{ display: "flex", marginTop: 8, fontSize: 40, fontWeight: 600 }}>{savingOf(entries[0].item)}</div>
        </div>
        <div style={{ display: "flex", fontSize: 200, lineHeight: 0.9, color: "#ffe14d" }}>{formatMxn(entries[0].item.priceMxn ?? 0)}</div>
      </div>
      : <div style={{ position: "absolute", display: "flex", left: SIDE, top: FLOOR + 24, width: CONTENT, height: 200 }}>
        {entries.map(({ item }) => {
          const name = shortName(item.name);
          return <div key={item.mainId} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: column, padding: "0 6px" }}>
            <div style={{ display: "flex", fontSize: Math.min(104, column * 0.46), lineHeight: 1, color: "#ffe14d" }}>{formatMxn(item.priceMxn ?? 0)}</div>
            <div style={{ ...line, justifyContent: "center", marginTop: 6, width: column - 12, textAlign: "center", fontSize: fitText(name, column - 20, 3, [40, 35, 31, 28, 25, 22]), lineHeight: 1.02 }}>{name}</div>
          </div>;
        })}
      </div>}
    <div style={{ position: "absolute", display: "flex", alignItems: "center", justifyContent: "space-between", left: SIDE, bottom: 26, width: CONTENT }}>
      <div style={{ display: "flex", fontSize: 50 }}>sigfriedlootbox.com</div>
      <div style={{ display: "flex", fontSize: 28, fontWeight: 600, lineHeight: 1.2, justifyContent: "flex-end", textAlign: "right" }}>{PRICE_NOTE}</div>
    </div>
  </div>;
}
