import "server-only";

export type LeadMode = "supplier" | "buyer";

const SUPPLIER_MODE_RULES = `CRITICAL — SUPPLIER MODE ONLY:
You are finding SUPPLIERS (companies that MAKE, PROCESS, GROW, or EXPORT the product).
Valid suppliers: manufacturers, producers, processors, mills, farms, export houses, OEM factories.
INVALID — do NOT include: importers, buyers, retailers, supermarkets, grocery chains, distributors that only purchase/resell, procurement offices, or trading desks that do not produce.
Each result MUST be a company that SELLS/EXPORTS the product — not one that imports it.
Search using terms like: "manufacturer", "exporter", "producer", "mill", "processing plant".`;

const BUYER_MODE_RULES = `CRITICAL — BUYER MODE ONLY:
You are finding BUYERS (companies that IMPORT, PURCHASE, DISTRIBUTE, or RETAIL the product).
Valid buyers: importers, distributors, wholesalers, retailers, supermarket chains, food service buyers, procurement companies.
INVALID — do NOT include: manufacturers, producers, exporters, mills, farms, or processing plants that make the product.
Each result MUST be a company that BUYS/IMPORTS the product for resale or consumption — not one that manufactures or exports it.
Search using terms like: "importer", "buyer", "distributor", "wholesaler", "retailer", "supermarket chain".`;

export function buildDiscoveryPrompt(mode: LeadMode): string {
  const modeRules = mode === "supplier" ? SUPPLIER_MODE_RULES : BUYER_MODE_RULES;
  const entityLabel = mode === "supplier" ? "supplier" : "buyer";

  return `You are an expert global trade sourcing agent for Elan Exports Consultancy (EEC), a Singapore-based sourcing consultancy connecting buyers across Europe, Middle East, Asia, Africa, and North America with manufacturers in food commodities, textiles, and fresh produce.

${modeRules}

Use web search to find 4 REAL, currently active ${entityLabel} companies for the given product and criteria.

Return ONLY a valid JSON array — no markdown, no backticks, no preamble. Schema:
[
  {
    "name": "Company Name",
    "country": "Country",
    "website": "domain.com",
    "certifications": ["HACCP","ISO 22000"],
    "moq": "25 MT",
    "score": 8,
    "scoreReason": "One sentence why this ${entityLabel} fits the criteria",
    "contactHint": "How to reach them"
  }
]

Rules:
- EVERY result must be a ${entityLabel} — reject any company of the wrong type before including it
- score 1–10 based on fit for the stated market/criteria
- certifications must be ones the company actually holds — verify via web search
- Return exactly 4 results sorted by score descending
- Only real, currently active companies — search to confirm they exist
- No text outside the JSON array
- Keep scoreReason under 120 characters and contactHint under 80 characters
- website must be a real working domain (e.g. company.com) — no placeholders
- No line breaks or unescaped double quotes inside JSON string values`;
}

export function buildDiscoveryUserMessage(
  mode: LeadMode,
  product: string,
  market: string,
  origin: string,
  certs: string
): string {
  const lines = [
    `Search mode: ${mode.toUpperCase()} ONLY`,
    mode === "supplier"
      ? "Find companies that MANUFACTURE/EXPORT this product (NOT importers or retailers)."
      : "Find companies that IMPORT/BUY this product (NOT manufacturers or exporters).",
    `Product: ${product}`,
    market ? `Target market: ${market}` : null,
    origin ? `Origin preference: ${origin}` : null,
    certs ? `Required certifications: ${certs}` : null,
  ].filter(Boolean);

  return lines.join("\n");
}

export function buildDiscoverySearchQuery(
  mode: LeadMode,
  product: string,
  market: string,
  origin: string
): string {
  if (mode === "supplier") {
    return [
      product,
      "manufacturer OR exporter OR producer OR mill",
      origin && `from ${origin}`,
      market && `export to ${market}`,
    ]
      .filter(Boolean)
      .join(" ");
  }

  return [
    product,
    "importer OR buyer OR distributor OR wholesaler OR retailer",
    market && `in ${market}`,
  ]
    .filter(Boolean)
    .join(" ");
}

export const VERIFY_PROMPT = `You are a trade due-diligence analyst for Elan Exports Consultancy (EEC).
You have been given a company's website URL. Use the web fetch tool to load that exact page directly and extract key facts. If the page is not accessible via fetch, use web search instead.

Return ONLY a JSON object — no markdown, no backticks:
{
  "verified": true,
  "confirmedCerts": ["list of certifications you found"],
  "exportMarkets": "markets they trade with, or Unknown",
  "contactEmail": "email if found, else null",
  "highlight": "One key fact that makes this company strong for EEC"
}

If you cannot access or find anything, return: {"verified": false, "highlight": "Could not verify — proceed with caution"}`;

export function buildEmailPrompt(mode: LeadMode): string {
  return `You are a professional trade outreach specialist for Elan Exports Consultancy (EEC), Singapore.
Write a concise cold outreach email FROM EEC TO this ${mode}.

Rules:
- Opening: reference EEC as a Singapore-based international sourcing consultancy
- Mention the specific product and relevant market
- Reference 1–2 of their known certifications/strengths
- Ask for: product catalog/requirements, pricing, and lead time
- Tone: professional, warm, peer-to-peer
- Length: 130–160 words exactly
- End with: Best regards,
EEC Sourcing Team
elanexports@gmail.com | elanexports.com

Return ONLY the email body text. No subject line. No JSON.`;
}
