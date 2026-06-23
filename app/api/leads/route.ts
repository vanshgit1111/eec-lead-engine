import { NextRequest, NextResponse } from "next/server";
import { deleteLead, getLeads, insertLead, type LeadMode } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const modeParam = request.nextUrl.searchParams.get("mode");
    const mode =
      modeParam === "supplier" || modeParam === "buyer"
        ? (modeParam as LeadMode)
        : undefined;

    const leads = await getLeads(mode);
    return NextResponse.json({ leads });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch leads";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const mode = body.mode as LeadMode;
    if (!mode || (mode !== "supplier" && mode !== "buyer")) {
      return NextResponse.json(
        { error: "mode must be 'supplier' or 'buyer'" },
        { status: 400 }
      );
    }

    const result = await insertLead({
      mode,
      name: String(body.name || ""),
      country: String(body.country || ""),
      website: String(body.website || ""),
      certifications: Array.isArray(body.certifications)
        ? body.certifications
        : [],
      moq: String(body.moq || ""),
      score: Number(body.score) || 0,
      scoreReason: String(body.scoreReason || body.score_reason || ""),
      contactHint: String(body.contactHint || body.contact_hint || ""),
      verified: Boolean(body.verified),
      confirmedCerts: Array.isArray(body.confirmedCerts)
        ? body.confirmedCerts
        : Array.isArray(body.confirmed_certs)
          ? body.confirmed_certs
          : [],
      exportMarkets: String(body.exportMarkets || body.export_markets || ""),
      contactEmail: body.contactEmail ?? body.contact_email ?? null,
      highlight: String(body.highlight || ""),
    });

    if ("duplicate" in result) {
      return NextResponse.json(
        { error: result.message, duplicate: true },
        { status: 409 }
      );
    }

    return NextResponse.json({ lead: result.lead }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save lead";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const idParam = request.nextUrl.searchParams.get("id");
    const id = Number(idParam);

    if (!idParam || Number.isNaN(id)) {
      return NextResponse.json(
        { error: "Valid id query parameter is required" },
        { status: 400 }
      );
    }

    const deleted = await deleteLead(id);

    if (!deleted) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete lead";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
