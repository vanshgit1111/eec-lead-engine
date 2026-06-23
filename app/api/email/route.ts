import { NextRequest, NextResponse } from "next/server";
import { callAI } from "@/lib/ai";
import { buildEmailPrompt } from "@/lib/prompts";
import type { LeadMode } from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const mode = body.mode as LeadMode;
    const product = String(body.product || "").trim();
    const market = String(body.market || "").trim();
    const lead = body.lead;

    if (!mode || (mode !== "supplier" && mode !== "buyer")) {
      return NextResponse.json(
        { error: "mode must be 'supplier' or 'buyer'" },
        { status: 400 }
      );
    }

    if (!lead || !lead.name) {
      return NextResponse.json(
        { error: "lead with name is required" },
        { status: 400 }
      );
    }

    const certs =
      lead.confirmedCerts?.length > 0
        ? lead.confirmedCerts
        : lead.certifications || [];

    const userMsg = [
      `Target ${mode}: ${lead.name}`,
      `Country: ${lead.country || "Unknown"}`,
      `Website: ${lead.website || "Unknown"}`,
      `Product: ${product}`,
      market ? `Market: ${market}` : null,
      certs.length ? `Certifications/strengths: ${certs.join(", ")}` : null,
      lead.highlight ? `Key highlight: ${lead.highlight}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    const system = buildEmailPrompt(mode);
    const { text: email } = await callAI(system, userMsg, { maxTokens: 1024 });

    return NextResponse.json({ email });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Email generation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
