import { NextResponse } from "next/server";

export async function GET() {
  const configured = Boolean(
    process.env.NOTION_TOKEN && process.env.NOTION_DATABASE_ID
  );

  return NextResponse.json({ configured });
}
