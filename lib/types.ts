export type LeadMode = "supplier" | "buyer";

export interface DiscoveryCandidate {
  name: string;
  country: string;
  website: string;
  certifications: string[];
  moq: string;
  score: number;
  scoreReason: string;
  contactHint: string;
}

export interface VerifyData {
  verified: boolean;
  confirmedCerts: string[];
  exportMarkets: string;
  contactEmail: string | null;
  highlight: string;
}

export interface EnrichedCandidate extends DiscoveryCandidate {
  verifyData?: VerifyData;
  verifying?: boolean;
  verifyError?: string;
}

export interface DiscoverySessionState {
  mode: LeadMode;
  product: string;
  market: string;
  origin: string;
  certs: string;
  candidates: EnrichedCandidate[];
  aiProvider: string | null;
  saveMessage: string | null;
}

const STORAGE_KEY = "eec-discovery-state";

export function isDiscoveryPageReload(): boolean {
  if (typeof window === "undefined") return false;
  const nav = performance.getEntriesByType("navigation")[0] as
    | PerformanceNavigationTiming
    | undefined;
  return nav?.type === "reload";
}

export function clearDiscoverySession(): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(STORAGE_KEY);
}

export function readDiscoveryStateOnMount(): DiscoverySessionState {
  const empty: DiscoverySessionState = {
    mode: "supplier",
    product: "",
    market: "",
    origin: "",
    certs: "",
    candidates: [],
    aiProvider: null,
    saveMessage: null,
  };

  if (typeof window === "undefined") return empty;

  if (isDiscoveryPageReload()) {
    clearDiscoverySession();
    return empty;
  }

  return loadDiscoverySession() ?? empty;
}

export function loadDiscoverySession(): DiscoverySessionState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as DiscoverySessionState;
  } catch {
    return null;
  }
}

export function saveDiscoverySession(state: DiscoverySessionState): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // sessionStorage full or unavailable — ignore
  }
}

export function scoreTier(score: number): "high" | "mid" | "low" {
  if (score >= 8) return "high";
  if (score >= 5) return "mid";
  return "low";
}

export function scoreBadgeClass(score: number): string {
  const tier = scoreTier(score);
  if (tier === "high") return "bg-emerald-100 text-emerald-800 border-emerald-200";
  if (tier === "mid") return "bg-amber-100 text-amber-800 border-amber-200";
  return "bg-red-100 text-red-700 border-red-200";
}

export {
  displayWebsite,
  formatWebsiteHref,
  websiteLinkIsSearchFallback,
} from "@/lib/website-utils";
