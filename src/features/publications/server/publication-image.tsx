import { ImageResponse } from "next/og";
import type { ReactElement } from "react";
import type { CatalogItem } from "@/features/catalog/domain/catalog-item";
import type { PublicationDesign, PublicationStyle } from "../domain/publication";
import { loadBrand, loadPicture } from "./publication-assets";
import { PUBLICATION_HEIGHT, PUBLICATION_WIDTH, type Entry, type StyleProps } from "./publication-parts";
import { ClassicStyle } from "./style-classic";
import { MosaicStyle } from "./style-mosaic";
import { StageStyle } from "./style-stage";
import { OfferStyle, type OfferCopy } from "./style-offer";
import { StickersStyle } from "./style-stickers";

const STYLES: Record<PublicationStyle, (props: StyleProps) => ReactElement> = { mosaic: MosaicStyle, stage: StageStyle, stickers: StickersStyle, classic: ClassicStyle };

export async function drawPublication(input: { design: PublicationDesign; style: PublicationStyle; offer?: OfferCopy; items: readonly CatalogItem[]; now: Date; origin: string }): Promise<ArrayBuffer> {
  const { design, style, items, now, origin } = input;
  const box = items.length === 1 ? 1000 : 700;
  const [brand, entries] = await Promise.all([
    loadBrand(),
    Promise.all(items.map(async (item): Promise<Entry> => ({ item, picture: await loadPicture(item.imageUrl ?? "", origin, box, { sticker: style === "stickers", closeUp: style === "stickers" && items.length > 3 }) }))),
  ]);
  const Style = STYLES[style];
  const props = { design, entries, brand, now };
  // La oferta tiene su propio cartel; los demás diseños usan el estilo elegido.
  const art = design === "offer" && input.offer ? <OfferStyle {...props} offer={input.offer} /> : <Style {...props} />;
  return new ImageResponse(art, {
    width: PUBLICATION_WIDTH,
    height: PUBLICATION_HEIGHT,
    fonts: [
      { name: "Barlow", data: new Uint8Array(brand.extraBold).buffer, weight: 800, style: "normal" },
      { name: "Barlow", data: new Uint8Array(brand.semiBold).buffer, weight: 600, style: "normal" },
      { name: "Lilita", data: new Uint8Array(brand.lilita).buffer, weight: 400, style: "normal" },
    ],
  }).arrayBuffer();
}
