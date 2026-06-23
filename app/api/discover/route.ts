import { NextRequest, NextResponse } from "next/server";
import { callAI, parseJsonFromResponse } from "@/lib/ai";
import { checkWebsiteReachable } from "@/lib/ai-utils";
import {
  filterCandidatesByMode,
  normalizeCandidate,
  type DiscoveryCandidate,
} from "@/lib/discovery-filter";
import {
  buildDiscoveryPrompt,
  buildDiscoverySearchQuery,
  buildDiscoveryUserMessage,
} from "@/lib/prompts";
import type { LeadMode } from "@/lib/db";

async function runDiscovery(
  mode: LeadMode,
  product: string,
  market: string,
  origin: string,
  certs: string,
  strict: boolean
): Promise<{ candidates: DiscoveryCandidate[]; provider: string }> {
  const system = buildDiscoveryPrompt(mode);
  const userMsg = strict
    ? `${buildDiscoveryUserMessage(mode, product, market, origin, certs)}

STRICT RETRY: Previous results included wrong company types. Return ONLY ${mode}s. Exclude all ${mode === "supplier" ? "importers, retailers, and buyers" : "manufacturers, exporters, and producers"}.`
    : buildDiscoveryUserMessage(mode, product, market, origin, certs);

  const searchQuery = buildDiscoverySearchQuery(mode, product, market, origin);
  const { text: raw, provider } = await callAI(system, userMsg, {
    useSearch: true,
    searchQuery,
  });

  const parsed = parseJsonFromResponse<DiscoveryCandidate[]>(raw);
  const normalized = parsed.map(normalizeCandidate);
  const filtered = filterCandidatesByMode(normalized, mode);

  return { candidates: filtered, provider };
}

async function dropUnreachableWebsites(
  candidates: DiscoveryCandidate[]
): Promise<DiscoveryCandidate[]> {
  const checked = await Promise.all(
    candidates.map(async (candidate) => {
      if (!candidate.website) return candidate;
      const reachable = await checkWebsiteReachable(candidate.website);
      if (reachable) return candidate;
      return { ...candidate, website: "" };
    })
  );
  return checked;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const mode = body.mode as LeadMode;
    const product = String(body.product || "").trim();
    const market = String(body.market || "").trim();
    const origin = String(body.origin || "").trim();
    const certs = String(body.certs || "").trim();

    if (!mode || (mode !== "supplier" && mode !== "buyer")) {
      return NextResponse.json(
        { error: "mode must be 'supplier' or 'buyer'" },
        { status: 400 }
      );
    }

    if (!product) {
      return NextResponse.json(
        { error: "product is required" },
        { status: 400 }
      );
    }

    let { candidates, provider } = await runDiscovery(
      mode,
      product,
      market,
      origin,
      certs,
      false
    );

    if (candidates.length < 4) {
      const retry = await runDiscovery(
        mode,
        product,
        market,
        origin,
        certs,
        true
      );
      if (retry.candidates.length > candidates.length) {
        candidates = retry.candidates;
        provider = retry.provider;
      }
    }

    if (candidates.length === 0) {
      return NextResponse.json(
        {
          error: `No valid ${mode}s found. Try adjusting product or market criteria.`,
        },
        { status: 502 }
      );
    }

    candidates = candidates
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);

    candidates = await dropUnreachableWebsites(candidates);

    return NextResponse.json({ candidates, provider, mode });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Discovery failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
