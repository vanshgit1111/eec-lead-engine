import { NextRequest, NextResponse } from "next/server";
import { callAI, parseJsonFromResponse, toFullUrl } from "@/lib/ai";
import { fetchPageText } from "@/lib/ai-utils";
import { callGroq } from "@/lib/groq";
import { VERIFY_PROMPT } from "@/lib/prompts";

export interface VerifyData {
  verified: boolean;
  confirmedCerts: string[];
  exportMarkets: string;
  contactEmail: string | null;
  highlight: string;
}

const FALLBACK_VERIFY: VerifyData = {
  verified: false,
  confirmedCerts: [],
  exportMarkets: "Unknown",
  contactEmail: null,
  highlight: "Could not verify — proceed with caution",
};

async function runFastVerify(
  name: string,
  website: string,
  product: string
): Promise<VerifyData | null> {
  if (!process.env.GROQ_API_KEY?.trim()) return null;

  const fullUrl = toFullUrl(website);
  let userMsg = `Company: ${name}
Website URL: ${fullUrl}
Product context: ${product || "general trade commodities"}

Verify this company using the website content and search results below.`;

  const pageText = await fetchPageText(fullUrl);
  if (pageText) {
    userMsg += `\n\n--- Website page content ---\n${pageText.slice(0, 8000)}`;
  }

  try {
    const raw = await callGroq(VERIFY_PROMPT, userMsg, {
      useSearch: true,
      searchQuery: `${name} ${website} company certifications`,
      maxTokens: 1024,
    });
    return parseJsonFromResponse<VerifyData>(raw);
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const name = String(body.name || "").trim();
    const website = String(body.website || "").trim();
    const product = String(body.product || "").trim();

    if (!name || !website) {
      return NextResponse.json(
        { error: "name and website are required" },
        { status: 400 }
      );
    }

    const fullUrl = toFullUrl(website);
    let verifyData: VerifyData | null = await runFastVerify(
      name,
      website,
      product
    );

    if (!verifyData) {
      const userMsg = `Company: ${name}
Website URL: ${fullUrl}
Product context: ${product || "general trade commodities"}

Verify this company.`;

      try {
        const { text: raw } = await callAI(VERIFY_PROMPT, userMsg, {
          websiteUrl: fullUrl,
          useSearch: true,
          searchQuery: `${name} ${website} certifications`,
          maxTokens: 1024,
        });
        verifyData = parseJsonFromResponse<VerifyData>(raw);
      } catch {
        verifyData = FALLBACK_VERIFY;
      }
    }

    if (!Array.isArray(verifyData.confirmedCerts)) {
      verifyData.confirmedCerts = [];
    }

    return NextResponse.json({ verifyData });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Verification failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
