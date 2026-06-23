import type { LeadMode } from "@/lib/db";
import { sanitizeWebsite } from "@/lib/website-utils";

export interface DiscoveryCandidate {
  name: string;
  country: string;
  website: string;
  certifications: string[];
  moq: string;
  score: number;
  scoreReason: string;
  contactHint: string;
}

const SUPPLIER_REJECT =
  /\b(importer|imports?|importing|retailer|retail chain|supermarket|grocery chain|hypermarket|procurement office|buyer of|purchases? from|distributes? imported)\b/i;

const SUPPLIER_REQUIRE =
  /\b(manufacturer|producer|exporter|export|mill|processing|factory|grower|farm|milling|packer|supplier|production|processes?)\b/i;

const BUYER_REJECT =
  /\b(manufacturer|produces?|producer|exporter|exports?|exporting|mill owner|processing plant|factory produces|grower|farm produces|milling company)\b/i;

const BUYER_REQUIRE =
  /\b(importer|imports?|buyer|distributor|wholesaler|retailer|supermarket|hypermarket|retail chain|procurement|trading company|food service|reseller)\b/i;

function combinedText(c: DiscoveryCandidate): string {
  return `${c.name} ${c.scoreReason} ${c.contactHint}`.toLowerCase();
}

export function looksLikeWrongMode(
  candidate: DiscoveryCandidate,
  mode: LeadMode
): boolean {
  const text = combinedText(candidate);

  if (mode === "supplier") {
    if (SUPPLIER_REJECT.test(text)) return true;
    if (
      !SUPPLIER_REQUIRE.test(text) &&
      SUPPLIER_REJECT.test(`${candidate.name} ${candidate.scoreReason}`)
    ) {
      return true;
    }
    if (/\blargest importer\b|\bleading importer\b|\bmajor importer\b/i.test(text)) {
      return true;
    }
    return false;
  }

  if (BUYER_REJECT.test(text)) return true;
  if (/\bexport house\b|\bexport company\b|\bmanufacturing\b/i.test(text)) {
    return true;
  }
  if (!BUYER_REQUIRE.test(text) && /\bexports?\b/i.test(text)) {
    return true;
  }
  return false;
}

export function filterCandidatesByMode(
  candidates: DiscoveryCandidate[],
  mode: LeadMode
): DiscoveryCandidate[] {
  return candidates.filter((c) => !looksLikeWrongMode(c, mode));
}

export function normalizeCandidate(c: DiscoveryCandidate): DiscoveryCandidate {
  return {
    ...c,
    name: String(c.name || "").trim(),
    country: String(c.country || "").trim(),
    website: sanitizeWebsite(String(c.website || "")),
    certifications: Array.isArray(c.certifications) ? c.certifications : [],
    moq: String(c.moq || "").trim(),
    score: Number(c.score) || 0,
    scoreReason: String(c.scoreReason || "").trim(),
    contactHint: String(c.contactHint || "").trim(),
  };
}
