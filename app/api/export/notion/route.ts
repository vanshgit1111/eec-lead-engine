import { NextRequest, NextResponse } from "next/server";
import { getLeadById, getLeads } from "@/lib/db";

interface NotionProperty {
  [key: string]: unknown;
}

function buildNotionProperties(lead: {
  mode: string;
  name: string;
  country: string;
  website: string;
  certifications: string[];
  moq: string;
  score: number;
  score_reason: string;
  contact_hint: string;
  verified: boolean;
  confirmed_certs: string[];
  export_markets: string;
  contact_email: string | null;
  highlight: string;
}): NotionProperty {
  return {
    Name: { title: [{ text: { content: lead.name } }] },
    Mode: { select: { name: lead.mode } },
    Country: { rich_text: [{ text: { content: lead.country } }] },
    Website: { url: `https://${lead.website}` },
    Score: { number: lead.score },
    Verified: { checkbox: lead.verified },
    MOQ: { rich_text: [{ text: { content: lead.moq || "N/A" } }] },
    Certifications: {
      rich_text: [{ text: { content: lead.certifications.join(", ") || "None" } }],
    },
    "Score Reason": {
      rich_text: [{ text: { content: lead.score_reason || "" } }],
    },
    Highlight: {
      rich_text: [{ text: { content: lead.highlight || "" } }],
    },
    "Export Markets": {
      rich_text: [{ text: { content: lead.export_markets || "Unknown" } }],
    },
    "Contact Email": {
      rich_text: [{ text: { content: lead.contact_email || "" } }],
    },
  };
}

export async function POST(request: NextRequest) {
  try {
    const token = process.env.NOTION_TOKEN;
    const databaseId = process.env.NOTION_DATABASE_ID;

    if (!token || !databaseId) {
      return NextResponse.json(
        {
          error:
            "Notion export is not configured. Set NOTION_TOKEN and NOTION_DATABASE_ID in your environment.",
        },
        { status: 501 }
      );
    }

    const body = await request.json();
    const ids: number[] = Array.isArray(body.ids) ? body.ids : [];

    let leads;
    if (ids.length > 0) {
      const fetched = await Promise.all(ids.map((id) => getLeadById(id)));
      leads = fetched.filter((l): l is NonNullable<typeof l> => l !== null);
    } else {
      leads = await getLeads();
    }

    if (leads.length === 0) {
      return NextResponse.json(
        { error: "No leads to export to Notion" },
        { status: 404 }
      );
    }

    const results: { id: number; success: boolean; error?: string }[] = [];

    for (const lead of leads) {
      try {
        const response = await fetch("https://api.notion.com/v1/pages", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            "Notion-Version": "2022-06-28",
          },
          body: JSON.stringify({
            parent: { database_id: databaseId },
            properties: buildNotionProperties(lead),
          }),
        });

        if (!response.ok) {
          const errBody = await response.text();
          results.push({
            id: lead.id,
            success: false,
            error: errBody,
          });
        } else {
          results.push({ id: lead.id, success: true });
        }
      } catch (err) {
        results.push({
          id: lead.id,
          success: false,
          error: err instanceof Error ? err.message : "Unknown error",
        });
      }
    }

    const successCount = results.filter((r) => r.success).length;

    return NextResponse.json({
      pushed: successCount,
      total: leads.length,
      results,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Notion export failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
