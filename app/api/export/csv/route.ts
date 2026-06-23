import { NextRequest, NextResponse } from "next/server";
import { getLeads, leadToExportRow, type LeadMode } from "@/lib/db";

function escapeCsvField(value: string | number): string {
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(request: NextRequest) {
  try {
    const modeParam = request.nextUrl.searchParams.get("mode");
    const mode =
      modeParam === "supplier" || modeParam === "buyer"
        ? (modeParam as LeadMode)
        : undefined;

    const leads = await getLeads(mode);

    if (leads.length === 0) {
      return NextResponse.json(
        { error: "No leads to export" },
        { status: 404 }
      );
    }

    const rows = leads.map(leadToExportRow);
    const headers = Object.keys(rows[0]);
    const csvLines = [
      headers.join(","),
      ...rows.map((row) =>
        headers.map((h) => escapeCsvField(row[h] ?? "")).join(",")
      ),
    ];

    const csv = csvLines.join("\n");
    const filename = `eec-leads-${new Date().toISOString().slice(0, 10)}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "CSV export failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
