/** Shared website URL helpers (client + server safe). */

export function sanitizeWebsite(raw: string): string {
  if (!raw?.trim()) return "";

  let cleaned = raw
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .split(/[\s,|;]/)[0]
    .replace(/[)\]>"']+$/g, "")
    .replace(/^[\[(<"']+/g, "")
    .toLowerCase();

  cleaned = cleaned.split("?")[0].replace(/\/+$/, "");

  if (!cleaned || cleaned === "n/a" || cleaned === "none") return "";

  const domain = cleaned.split("/")[0];
  if (!isValidDomain(domain)) return "";

  return cleaned;
}

export function isValidDomain(domain: string): boolean {
  if (!domain || domain.length < 4 || !domain.includes(".")) return false;
  if (!/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/i.test(domain)) return false;
  if (domain.endsWith(".") || domain.startsWith("-")) return false;
  return true;
}

export function formatWebsiteHref(website: string, companyName?: string): string {
  const cleaned = sanitizeWebsite(website);
  if (cleaned && isValidDomain(cleaned.split("/")[0])) {
    return `https://${cleaned}`;
  }

  const query = companyName
    ? `${companyName} official website`
    : `${website.trim()} official website`;

  return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}

export function displayWebsite(website: string): string {
  const cleaned = sanitizeWebsite(website);
  if (cleaned) return cleaned.split("/")[0];
  return website.trim() || "Search company";
}

export function websiteLinkIsSearchFallback(
  website: string,
  companyName?: string
): boolean {
  const cleaned = sanitizeWebsite(website);
  return !cleaned || !isValidDomain(cleaned.split("/")[0]);
}
