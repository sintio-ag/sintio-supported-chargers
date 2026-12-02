type Logo = {
  urlPng: string;
  urlWebp: string;
  size: string;
};

export type OcpiRole =
  "CPO" | "EMSP" | "HUB" | "NSP" | "SCSP" | "NAP" | "OTHER";

export type RoamingPartnerStatus = "ACTIVE" | "IN_PREPARATION";

export type RoamingPartnerParty = {
  countryCode: string; // ISO 3166-1 alpha-2, e.g. "SE"
  partyId: string; // 3 characters, e.g. "ESP"
  role: OcpiRole;
  flagUrlSvg: string; // flag of countryCode
};

// Legal entity behind a brand that is not the partner itself
export type RoamingPartnerCompany = {
  legalName: string;
  street: string | null;
  postalCode: string | null;
  city: string | null;
  country: string; // ISO 3166-1 alpha-2
  countryFlagUrlSvg: string; // flag of country
  vatId: string | null;
};

// What is shown to drivers: name and logo of one or more parties
export type RoamingPartnerBrand = {
  id: string; // unique over all partners, also the image folder name
  name: string;
  company: RoamingPartnerCompany | null; // null when the brand belongs to the partner itself
  website: string | null;
  roles: OcpiRole[];
  parties: RoamingPartnerParty[]; // unique by countryCode + partyId over all brands
  logos: Logo[]; // empty when no logo is available
  logoUrlSvg: string | null; // null when the original is only a pixel graphic
};

// The company Sintio has the roaming contract and connection with
export type RoamingPartner = {
  id: string;
  name: string;
  legalName: string | null;
  street: string | null;
  postalCode: string | null;
  city: string | null;
  country: string; // ISO 3166-1 alpha-2 of the legal entity, may differ from party country codes
  countryFlagUrlSvg: string; // flag of country
  vatId: string | null;
  website: string | null;
  roles: OcpiRole[];
  status: RoamingPartnerStatus;
  brands: RoamingPartnerBrand[]; // at least one
};
