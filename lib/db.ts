import "server-only";
import { createClient, Client } from "@libsql/client";

export type LeadMode = "supplier" | "buyer";

export interface Lead {
  id: number;
  mode: LeadMode;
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
  saved_at: string;
}

export interface LeadInput {
  mode: LeadMode;
  name: string;
  country: string;
  website: string;
  certifications: string[];
  moq: string;
  score: number;
  scoreReason: string;
  contactHint: string;
  verified: boolean;
  confirmedCerts: string[];
  exportMarkets: string;
  contactEmail: string | null;
  highlight: string;
}

let db: Client | null = null;
let schemaReady = false;

function getDb(): Client {
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;

  if (!url || !authToken) {
    throw new Error(
      "TURSO_DATABASE_URL and TURSO_AUTH_TOKEN are required. Set them in .env.local."
    );
  }

  if (!db) {
    db = createClient({ url, authToken });
  }

  return db;
}

export async function ensureSchema(): Promise<void> {
  if (schemaReady) return;

  const client = getDb();

  await client.execute(`
    CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mode TEXT NOT NULL CHECK(mode IN ('supplier', 'buyer')),
      name TEXT NOT NULL,
      country TEXT NOT NULL,
      website TEXT NOT NULL,
      certifications TEXT NOT NULL DEFAULT '[]',
      moq TEXT NOT NULL DEFAULT '',
      score INTEGER NOT NULL DEFAULT 0,
      score_reason TEXT NOT NULL DEFAULT '',
      contact_hint TEXT NOT NULL DEFAULT '',
      verified INTEGER NOT NULL DEFAULT 0,
      confirmed_certs TEXT NOT NULL DEFAULT '[]',
      export_markets TEXT NOT NULL DEFAULT '',
      contact_email TEXT,
      highlight TEXT NOT NULL DEFAULT '',
      saved_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(mode, website)
    )
  `);

  schemaReady = true;
}

function normalizeWebsite(url: string): string {
  let domain = url.trim().toLowerCase();
  domain = domain.replace(/^https?:\/\//, "");
  domain = domain.replace(/^www\./, "");
  domain = domain.replace(/\/+$/, "");
  domain = domain.split("/")[0];
  return domain;
}

function rowToLead(row: Record<string, unknown>): Lead {
  return {
    id: Number(row.id),
    mode: row.mode as LeadMode,
    name: String(row.name),
    country: String(row.country),
    website: String(row.website),
    certifications: JSON.parse(String(row.certifications || "[]")) as string[],
    moq: String(row.moq || ""),
    score: Number(row.score),
    score_reason: String(row.score_reason || ""),
    contact_hint: String(row.contact_hint || ""),
    verified: Boolean(row.verified),
    confirmed_certs: JSON.parse(
      String(row.confirmed_certs || "[]")
    ) as string[],
    export_markets: String(row.export_markets || ""),
    contact_email: row.contact_email ? String(row.contact_email) : null,
    highlight: String(row.highlight || ""),
    saved_at: String(row.saved_at),
  };
}

export async function insertLead(
  input: LeadInput
): Promise<{ lead: Lead } | { duplicate: true; message: string }> {
  await ensureSchema();
  const client = getDb();
  const website = normalizeWebsite(input.website);

  const existing = await client.execute({
    sql: "SELECT id FROM leads WHERE mode = ? AND website = ?",
    args: [input.mode, website],
  });

  if (existing.rows.length > 0) {
    return {
      duplicate: true,
      message: "Already in pipeline — this company is saved for this mode.",
    };
  }

  const result = await client.execute({
    sql: `INSERT INTO leads (
      mode, name, country, website, certifications, moq, score,
      score_reason, contact_hint, verified, confirmed_certs,
      export_markets, contact_email, highlight
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      input.mode,
      input.name,
      input.country,
      website,
      JSON.stringify(input.certifications),
      input.moq,
      input.score,
      input.scoreReason,
      input.contactHint,
      input.verified ? 1 : 0,
      JSON.stringify(input.confirmedCerts),
      input.exportMarkets,
      input.contactEmail,
      input.highlight,
    ],
  });

  const id = Number(result.lastInsertRowid);
  const lead = await getLeadById(id);
  if (!lead) {
    throw new Error("Failed to retrieve inserted lead");
  }

  return { lead };
}

export async function getLeadById(id: number): Promise<Lead | null> {
  await ensureSchema();
  const client = getDb();

  const result = await client.execute({
    sql: "SELECT * FROM leads WHERE id = ?",
    args: [id],
  });

  if (result.rows.length === 0) return null;
  return rowToLead(result.rows[0] as Record<string, unknown>);
}

export async function getLeads(mode?: LeadMode): Promise<Lead[]> {
  await ensureSchema();
  const client = getDb();

  const result = mode
    ? await client.execute({
        sql: "SELECT * FROM leads WHERE mode = ? ORDER BY score DESC, saved_at DESC",
        args: [mode],
      })
    : await client.execute(
        "SELECT * FROM leads ORDER BY score DESC, saved_at DESC"
      );

  return result.rows.map((row) =>
    rowToLead(row as Record<string, unknown>)
  );
}

export async function deleteLead(id: number): Promise<boolean> {
  await ensureSchema();
  const client = getDb();

  const result = await client.execute({
    sql: "DELETE FROM leads WHERE id = ?",
    args: [id],
  });

  return result.rowsAffected > 0;
}

export function leadToExportRow(lead: Lead): Record<string, string | number> {
  return {
    ID: lead.id,
    Mode: lead.mode,
    Name: lead.name,
    Country: lead.country,
    Website: lead.website,
    Certifications: lead.certifications.join("; "),
    MOQ: lead.moq,
    Score: lead.score,
    "Score Reason": lead.score_reason,
    "Contact Hint": lead.contact_hint,
    Verified: lead.verified ? "Yes" : "No",
    "Confirmed Certs": lead.confirmed_certs.join("; "),
    "Export Markets": lead.export_markets,
    "Contact Email": lead.contact_email ?? "",
    Highlight: lead.highlight,
    "Saved At": lead.saved_at,
  };
}
