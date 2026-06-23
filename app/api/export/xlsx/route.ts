import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { getLeads, leadToExportRow, type LeadMode } from "@/lib/db";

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
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Leads");

    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
    const filename = `eec-leads-${new Date().toISOString().slice(0, 10)}.xlsx`;

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "XLSX export failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
