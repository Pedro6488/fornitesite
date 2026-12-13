import { describe, expect, it } from "vitest";
import type { CatalogItem } from "@/features/catalog/domain/catalog-item";
import { findCurrentOffer } from "./current-offer";

const entry = (mainId: string, offerId: string, name: string, finalPriceVbucks: number) => ({ mainId, offerId, name, finalPriceVbucks }) as CatalogItem;
const bundle = { itemMainId: "v2:/old", offerId: "v2:/old", name: "Kung Fu Panda Bundle", vbucksPrice: 4000 };

describe("findCurrentOffer", () => {
  it("keeps an offer that is still in the shop", () => {
    expect(findCurrentOffer(bundle, [entry("v2:/old", "v2:/old", bundle.name, 4000)])).toBe("v2:/old");
  });

  it("finds an item by its stable id", () => {
    expect(findCurrentOffer({ ...bundle, itemMainId: "Character_Po" }, [entry("Character_Po", "v2:/new", "Po", 1600)])).toBe("v2:/new");
  });

  it("finds a bundle whose offerId changed, only with the same name and price and no ambiguity", () => {
    const renewed = entry("v2:/new", "v2:/new", bundle.name, 4000);
    expect(findCurrentOffer(bundle, [renewed])).toBe("v2:/new");
    expect(findCurrentOffer(bundle, [entry("v2:/new", "v2:/new", bundle.name, 3000)])).toBeNull();
    expect(findCurrentOffer(bundle, [renewed, entry("v2:/other", "v2:/other", bundle.name, 4000)])).toBeNull();
  });

  it("never matches an individual item by name", () => {
    expect(findCurrentOffer({ ...bundle, itemMainId: "Character_Po" }, [entry("x", "v2:/new", bundle.name, 4000)])).toBeNull();
  });
});
