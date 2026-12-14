import { useMemo, useState } from "react";
import useFetch from "../hooks/useFetch";
import type {
  RoamingPartner,
  RoamingPartnerBrand,
} from "../types/roamingPartner";
import AlertDanger from "../components/ui/AlertDanger";
import Table from "../components/ui/Table";
import Spinner from "../components/ui/Spinner";
import {
  buildPartyIndex,
  findBrandByParty,
  flattenBrands,
  isSubBrand,
  partyKey,
} from "../utils/roamingPartners";

const Flag = ({ url, code }: { url: string; code: string }) => (
  <img
    src={url}
    alt={code}
    title={code}
    className="!my-0 h-3 w-4 shrink-0 rounded-sm border border-gray-200 object-cover"
    loading="lazy"
  />
);

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });

const RoamingPartners = () => {
  const baseUrl = import.meta.env.VITE_API_BASE_URL;
  const {
    data: roamingPartners,
    isLoading,
    error,
  } = useFetch<RoamingPartner[]>(`${baseUrl}/api/v2/roaming-partners.json`);

  const [search, setSearch] = useState("");

  const brandEntries = useMemo(
    () => flattenBrands(roamingPartners ?? []),
    [roamingPartners],
  );

  const partyIndex = useMemo(
    () => buildPartyIndex(brandEntries),
    [brandEntries],
  );

  // Partners (one contract each) plus the sub-eMSPs they connect
  const countByStatus = (status: RoamingPartner["status"]) => {
    const partners = (roamingPartners ?? []).filter(
      (partner) => partner.status === status,
    );
    const subBrands = partners.reduce(
      (sum, partner) =>
        sum +
        partner.brands.filter((brand) => isSubBrand(brand, partner)).length,
      0,
    );
    return {
      partners: partners.length,
      subBrands,
      total: partners.length + subBrands,
    };
  };
  const activeCount = countByStatus("ACTIVE");
  const inPreparationCount = countByStatus("IN_PREPARATION");

  const countBreakdown = ({ partners, subBrands }: typeof activeCount) =>
    `${partners} ${partners === 1 ? "partner" : "partners"} + ${subBrands} ${subBrands === 1 ? "sub-eMSP" : "sub-eMSPs"}`;

  const headers = ["Logo", "Name", "Parties", "Roles", "Address", "Website"];

  const getLogoForBrand = (brand: RoamingPartnerBrand) =>
    brand.logos.find((entry) => entry.size === "100") || brand.logos[0];

  // A full party ID like "SE*ESP" or "SE-ESP" resolves to exactly one brand,
  // anything else is a free text search over names, city and parties
  const searchTerm = search.trim().toLowerCase();
  const partyMatch = searchTerm
    ? findBrandByParty(partyIndex, searchTerm)
    : undefined;
  const filteredEntries = partyMatch
    ? [partyMatch]
    : searchTerm
      ? brandEntries.filter(({ brand, partner }) =>
          [
            brand.name,
            partner.name,
            partner.legalName,
            partner.city,
            partner.country,
            ...brand.parties.map((party) =>
              partyKey(party.countryCode, party.partyId),
            ),
          ].some((value) => value?.toLowerCase().includes(searchTerm)),
        )
      : brandEntries;

  const content = filteredEntries.map(({ brand, partner }) => ({
    Logo: (() => {
      const cell = (() => {
        const logo = getLogoForBrand(brand);

        if (brand.logoUrlSvg) {
          return (
            <img
              src={brand.logoUrlSvg}
              alt={`${brand.name} logo`}
              className="!my-0 h-[50px] w-[75px] object-contain"
              loading="lazy"
            />
          );
        }

        if (!logo) {
          return <span className="text-xs text-gray-400">No logo</span>;
        }

        return (
          <picture>
            <source srcSet={logo.urlWebp} type="image/webp" />
            <img
              src={logo.urlPng}
              alt={`${brand.name} logo`}
              className="!my-0 h-[50px] w-[75px] object-contain"
              loading="lazy"
            />
          </picture>
        );
      })();

      // Sub-brands are indented below their partner
      return isSubBrand(brand, partner) ? (
        <div className="flex items-center gap-2 pl-12">
          <span aria-hidden="true" className="text-gray-300">
            ↳
          </span>
          {cell}
        </div>
      ) : (
        cell
      );
    })(),
    Name: (() => {
      const legalName = brand.company?.legalName ?? partner.legalName;
      return (
        <div className={isSubBrand(brand, partner) ? "pl-12" : undefined}>
          {brand.name}
          {partner.status === "IN_PREPARATION" && (
            <span className="ml-2 whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
              In preparation
            </span>
          )}
          {isSubBrand(brand, partner) && (
            <span className="block text-xs text-gray-500">
              via {partner.name}
            </span>
          )}
          {/* Skip the legal name when it only repeats the brand name */}
          {legalName && legalName !== brand.name && (
            <span className="block text-xs">{legalName}</span>
          )}
        </div>
      );
    })(),
    Parties: (
      <>
        {brand.parties.map((party) => (
          <span
            className="mb-1 flex items-center gap-2 whitespace-nowrap last:mb-0"
            key={partyKey(party.countryCode, party.partyId)}
          >
            <Flag url={party.flagUrlSvg} code={party.countryCode} />
            <code>{partyKey(party.countryCode, party.partyId)}</code>
          </span>
        ))}
      </>
    ),
    Roles: brand.roles
      .map((role) => (role === "EMSP" ? "eMSP" : role))
      .join(", "),
    // A sub-brand shows the address of its own company
    Address: (() => {
      const address = brand.company ?? partner;
      return (
        <>
          {address.street && <span className="block">{address.street}</span>}
          <span className="block whitespace-nowrap">
            {[address.postalCode, address.city].filter(Boolean).join(" ")}
          </span>
          <span className="block text-xs">
            {countryNames.of(address.country) ?? address.country}
          </span>
        </>
      );
    })(),
    Website: (() => {
      const website = brand.website;
      return website?.startsWith("http") ? (
        <a
          href={website}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sintio-dark-blue underline"
        >
          {new URL(website).hostname.replace(/^www\./, "")}
        </a>
      ) : (
        website
      );
    })(),
  }));

  return (
    <div className="max-w-screen-xxl prose mx-auto my-4 rounded-lg border bg-white p-6">
      <h1>Roaming Partners</h1>
      {roamingPartners && (
        <div className="not-prose my-4 flex flex-wrap gap-4">
          <div className="min-w-48 rounded-lg border px-4 py-3">
            <div className="text-3xl font-semibold text-sintio-dark-blue">
              {activeCount.total}
            </div>
            <div className="text-sm text-gray-600">
              Active roaming partners &amp; sub-eMSPs
            </div>
            <div className="mt-1 text-xs text-gray-500">
              {countBreakdown(activeCount)}
            </div>
          </div>
          <div className="min-w-48 max-w-md rounded-lg border px-4 py-3">
            <div className="text-3xl font-semibold text-amber-700">
              {inPreparationCount.total}
            </div>
            <div className="text-sm text-gray-600">In preparation</div>
            <div className="mt-1 text-xs text-gray-500">
              {countBreakdown(inPreparationCount)}
            </div>
            <div className="mt-1 text-xs text-gray-500">
              Technically ready, only the contract signature is still pending.
            </div>
          </div>
        </div>
      )}
      <p>
        OCPI roaming partners of Sintio. Partners marked as in preparation are
        technically connected and ready, but not live yet because the contract
        has not been signed. A partner can operate several OCPI parties, each
        identified by a country code and a party ID (e.g. <code>SE*ESP</code>).
        The role describes what a partner does with Sintio:
      </p>
      <ul>
        <li>
          <strong>eMSP</strong> (e-Mobility Service Provider): Offers drivers a
          charging app or card. Drivers of an active eMSP can start and pay for
          charging sessions at Sintio charging stations.
        </li>
        <li>
          <strong>NSP</strong> (Navigation Service Provider): Shows Sintio
          charging stations with availability and prices in maps, apps or route
          planners. Drivers cannot charge through an NSP.
        </li>
        <li>
          <strong>NAP</strong> (National Access Point): The official national
          platform for charging station data, run by a public authority. In
          Switzerland this is the Swiss Federal Office of Energy (SFOE) with
          ich-tanke-strom.ch.
        </li>
      </ul>
      <p>
        A partner can also connect parties of other companies. These are shown
        with their own name and logo and marked with the partner that connects
        them (e.g. <em>via JOYA</em>). Party IDs are assigned per country by a
        national ID registration office. The registers are public, e.g. the{" "}
        <a
          href="https://www.energieschweiz.ch/ladeinfrastruktur/werkzeuge/id-fuer-ladestationsbetreiber-cpo-und-ladeserviceanbieter-emp/schweizer-id-register/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-sintio-dark-blue underline"
        >
          Swiss ID register
        </a>{" "}
        and the{" "}
        <a
          href="https://www.benelux-idro.eu/en/id-register"
          target="_blank"
          rel="noopener noreferrer"
          className="text-sintio-dark-blue underline"
        >
          Benelux ID register
        </a>{" "}
        (Belgium, the Netherlands and Luxembourg).
      </p>
      <input
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search name, city or party ID (e.g. SE*ESP)"
        className="my-4 w-96 max-w-full rounded-lg border bg-white px-3 py-2 text-sm text-gray-600 outline-none focus:ring-2 focus:ring-sintio-dark-blue focus:ring-offset-2"
      />
      {error && <AlertDanger message={error} />}
      {isLoading ? <Spinner /> : <Table headers={headers} content={content} />}
    </div>
  );
};

export default RoamingPartners;
