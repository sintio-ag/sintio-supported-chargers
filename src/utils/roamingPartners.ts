import type {
  RoamingPartner,
  RoamingPartnerBrand,
} from "../types/roamingPartner";

export type BrandEntry = {
  brand: RoamingPartnerBrand;
  partner: RoamingPartner;
};

// OCPI parties are only unique by country code + party id, e.g. "SE*ESP".
export const partyKey = (countryCode: string, partyId: string) =>
  `${countryCode.trim().toUpperCase()}*${partyId.trim().toUpperCase()}`;

// Accepts "SE*ESP", "SE-ESP", "SE ESP" or "SEESP" and returns the normalized key.
export const parsePartyKey = (value: string): string | null => {
  const match = value
    .trim()
    .toUpperCase()
    .match(/^([A-Z]{2})[*\- ]?([A-Z0-9]{3})$/);
  return match ? partyKey(match[1], match[2]) : null;
};

// A brand with another name than its partner is a sub-brand (e.g. TCS via JOYA)
export const isSubBrand = (
  brand: RoamingPartnerBrand,
  partner: RoamingPartner,
) => brand.name !== partner.name;

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, "en", { sensitivity: "base" });

// One entry per brand, partners from A to Z, each followed by its sub-brands from A to Z
export const flattenBrands = (partners: RoamingPartner[]): BrandEntry[] =>
  [...partners]
    .sort(byName)
    .flatMap((partner) =>
      [...partner.brands]
        .sort(
          (a, b) =>
            Number(isSubBrand(a, partner)) - Number(isSubBrand(b, partner)) ||
            byName(a, b),
        )
        .map((brand) => ({ brand, partner })),
    );

export const buildPartyIndex = (entries: BrandEntry[]) => {
  const index = new Map<string, BrandEntry>();
  for (const entry of entries) {
    for (const party of entry.brand.parties) {
      index.set(partyKey(party.countryCode, party.partyId), entry);
    }
  }
  return index;
};

export const findBrandByParty = (
  index: Map<string, BrandEntry>,
  value: string,
): BrandEntry | undefined => {
  const key = parsePartyKey(value);
  return key ? index.get(key) : undefined;
};
