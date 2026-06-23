import "server-only";
import { jsonrepair } from "jsonrepair";
import { sanitizeWebsite } from "@/lib/website-utils";

function stripMarkdownFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function fixJsonControlChars(json: string): string {
  return json.replace(/"([^"\\]|\\.)*"/g, (match) =>
    match
      .replace(/\n/g, "\\n")
      .replace(/\r/g, "\\r")
      .replace(/\t/g, "\\t")
  );
}

export function parseJsonFromResponse<T>(raw: string): T {
  const trimmed = stripMarkdownFences(raw);
  const jsonMatch = trimmed.match(/(\[[\s\S]*\]|\{[\s\S]*\})/);
  const candidate = jsonMatch ? jsonMatch[1] : trimmed;

  const attempts = [
    candidate,
    fixJsonControlChars(candidate),
    candidate.replace(/,\s*}/g, "}").replace(/,\s*]/g, "]"),
    fixJsonControlChars(candidate.replace(/,\s*}/g, "}").replace(/,\s*]/g, "]")),
  ];

  let lastError: Error | null = null;
  for (const attempt of attempts) {
    try {
      return JSON.parse(attempt) as T;
    } catch {
      try {
        return JSON.parse(jsonrepair(attempt)) as T;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error("JSON parse failed");
      }
    }
  }

  throw lastError ?? new Error("Failed to parse JSON from AI response");
}

export function normalizeWebsite(url: string): string {
  return sanitizeWebsite(url);
}

export function toFullUrl(website: string): string {
  const cleaned = sanitizeWebsite(website);
  if (!cleaned) return "";
  return `https://${cleaned}`;
}

export async function checkWebsiteReachable(website: string): Promise<boolean> {
  const url = toFullUrl(website);
  if (!url) return false;

  const headers = {
    "User-Agent":
      "Mozilla/5.0 (compatible; EEC-Lead-Engine/1.0; +https://elanexports.com)",
    Accept: "text/html,application/xhtml+xml",
  };

  try {
    const head = await fetch(url, {
      method: "HEAD",
      headers,
      signal: AbortSignal.timeout(5000),
      redirect: "follow",
    });
    if (head.ok) return true;
    if (head.status !== 405 && head.status !== 403 && head.status !== 501) {
      return false;
    }
  } catch {
    // fall through to GET probe
  }

  try {
    const get = await fetch(url, {
      method: "GET",
      headers: { ...headers, Range: "bytes=0-0" },
      signal: AbortSignal.timeout(6000),
      redirect: "follow",
    });
    return get.ok || get.status === 206;
  } catch {
    return false;
  }
}

export async function fetchPageText(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; EEC-Lead-Engine/1.0; +https://elanexports.com)",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(12000),
      redirect: "follow",
    });

    if (!response.ok) return null;

    const html = await response.text();
    return html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 15000);
  } catch {
    return null;
  }
}
