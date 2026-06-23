"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type {
  DiscoveryCandidate,
  EnrichedCandidate,
  LeadMode,
  VerifyData,
} from "@/lib/types";
import {
  displayWebsite,
  formatWebsiteHref,
  websiteLinkIsSearchFallback,
} from "@/lib/website-utils";
import { scoreBadgeClass } from "@/lib/types";
import { useDiscoveryStore } from "@/components/discovery-store";

function ShieldIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={1.5}
      stroke="currentColor"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z"
      />
    </svg>
  );
}

function Spinner({ className }: { className?: string }) {
  return (
    <svg
      className={`eec-spinner ${className ?? "h-5 w-5"}`}
      viewBox="0 0 24 24"
      fill="none"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}

function VerifyStrip({ data }: { data: VerifyData }) {
  return (
    <div
      className={`mb-4 flex items-start gap-3 rounded-lg border px-4 py-3 ${
        data.verified
          ? "border-emerald-200 bg-emerald-50"
          : "border-amber-200 bg-amber-50"
      }`}
    >
      <ShieldIcon
        className={`mt-0.5 h-5 w-5 shrink-0 ${
          data.verified ? "text-emerald-600" : "text-amber-600"
        }`}
      />
      <div className="min-w-0 flex-1 text-sm">
        <p
          className={`font-semibold ${
            data.verified ? "text-emerald-800" : "text-amber-800"
          }`}
        >
          {data.verified ? "Verified via website" : "Verification incomplete"}
        </p>
        <p className="mt-1 text-slate-600">{data.highlight}</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
          {data.confirmedCerts?.length > 0 && (
            <span>Certs: {data.confirmedCerts.join(", ")}</span>
          )}
          {data.exportMarkets && data.exportMarkets !== "Unknown" && (
            <span>Markets: {data.exportMarkets}</span>
          )}
          {data.contactEmail && <span>Email: {data.contactEmail}</span>}
        </div>
      </div>
    </div>
  );
}

function LeadCard({
  candidate,
  mode,
  product,
  market,
  isTop,
  onSave,
  saving,
}: {
  candidate: EnrichedCandidate;
  mode: LeadMode;
  product: string;
  market: string;
  isTop: boolean;
  onSave: () => void;
  saving: boolean;
}) {
  const [emailText, setEmailText] = useState<string | null>(null);
  const [showEmail, setShowEmail] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const websiteHref = formatWebsiteHref(candidate.website, candidate.name);
  const websiteLabel = displayWebsite(candidate.website);
  const isSearchLink = websiteLinkIsSearchFallback(
    candidate.website,
    candidate.name
  );

  return (
    <div className="eec-card">
      {isTop && candidate.verifying && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-eec-border bg-slate-50 px-4 py-3 text-sm text-slate-600">
          <Spinner className="h-4 w-4 text-eec-blue" />
          Verifying top candidate via website…
        </div>
      )}

      {isTop && candidate.verifyError && !candidate.verifyData && (
        <div className="eec-error-banner mb-4">{candidate.verifyError}</div>
      )}

      {isTop && candidate.verifyData && (
        <VerifyStrip data={candidate.verifyData} />
      )}

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold text-eec-navy">{candidate.name}</h3>
          <p className="text-sm text-slate-500">
            {candidate.country} ·{" "}
            <a
              href={websiteHref}
              target="_blank"
              rel="noopener noreferrer"
              className={
                isSearchLink
                  ? "text-amber-600 hover:underline"
                  : "text-eec-blue hover:underline"
              }
              title={
                isSearchLink
                  ? "Invalid domain — opens Google search"
                  : `Open ${websiteLabel}`
              }
            >
              {isSearchLink ? `Search: ${candidate.name}` : websiteLabel}
            </a>
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full border px-3 py-1 text-sm font-bold ${scoreBadgeClass(candidate.score)}`}
        >
          {candidate.score}/10
        </span>
      </div>

      <p className="mt-3 text-sm text-slate-600">{candidate.scoreReason}</p>

      <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <span className="font-medium text-slate-700">MOQ: </span>
          <span className="text-slate-600">{candidate.moq || "N/A"}</span>
        </div>
        <div>
          <span className="font-medium text-slate-700">Contact: </span>
          <span className="text-slate-600">
            {candidate.contactHint || "See website"}
          </span>
        </div>
      </div>

      {candidate.certifications?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {candidate.certifications.map((cert) => (
            <span
              key={cert}
              className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
            >
              {cert}
            </span>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2 border-t border-eec-border pt-4">
        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className="eec-btn-teal"
        >
          {saving ? (
            <>
              <Spinner className="h-4 w-4" /> Saving…
            </>
          ) : (
            "Save to Pipeline"
          )}
        </button>
        <button
          type="button"
          onClick={async () => {
            setShowEmail(true);
            setEmailText(null);
            setEmailLoading(true);
            try {
              const res = await fetch("/api/email", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  mode,
                  product,
                  market,
                  lead: {
                    name: candidate.name,
                    country: candidate.country,
                    website: candidate.website,
                    certifications: candidate.certifications,
                    confirmedCerts:
                      candidate.verifyData?.confirmedCerts ??
                      candidate.certifications,
                    highlight: candidate.verifyData?.highlight ?? "",
                  },
                }),
              });
              const data = await res.json();
              if (data.error) {
                setEmailText(`Error: ${data.error}`);
              } else {
                setEmailText(data.email);
              }
            } catch {
              setEmailText("Error: Failed to generate email");
            } finally {
              setEmailLoading(false);
            }
          }}
          disabled={emailLoading}
          className="eec-btn-secondary"
        >
          {emailLoading ? (
            <>
              <Spinner className="h-4 w-4" /> Generating…
            </>
          ) : (
            "Generate outreach email"
          )}
        </button>
      </div>

      {showEmail && emailText && (
        <div className="mt-4 rounded-lg border border-eec-border bg-slate-50 p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Outreach Email
            </p>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(emailText)}
              className="text-xs font-medium text-eec-blue hover:underline"
            >
              Copy
            </button>
          </div>
          <pre className="whitespace-pre-wrap font-sans text-sm text-slate-700">
            {emailText}
          </pre>
        </div>
      )}
    </div>
  );
}

export default function DiscoveryPage() {
  const {
    ready,
    mode,
    product,
    market,
    origin,
    certs,
    candidates,
    aiProvider,
    saveMessage,
    setMode,
    setProduct,
    setMarket,
    setOrigin,
    setCerts,
    setCandidates,
    setAiProvider,
    setSaveMessage,
    clearResults,
  } = useDiscoveryStore();

  const [discovering, setDiscovering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const verifyRunRef = useRef(0);

  const verifyTopCandidate = useCallback(
    async (top: DiscoveryCandidate, runId: number) => {
      setCandidates((prev) =>
        prev.map((c, i) =>
          i === 0 ? { ...c, verifying: true, verifyError: undefined } : c
        )
      );

      try {
        const verifyRes = await fetch("/api/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: top.name,
            website: top.website,
            product,
          }),
        });
        const result = await verifyRes.json();

        if (verifyRunRef.current !== runId) return;

        setCandidates((prev) =>
          prev.map((c, i) =>
            i === 0
              ? {
                  ...c,
                  verifying: false,
                  verifyData: result.verifyData ?? {
                    verified: false,
                    confirmedCerts: [],
                    exportMarkets: "Unknown",
                    contactEmail: null,
                    highlight:
                      result.error ??
                      "Could not verify — proceed with caution",
                  },
                  verifyError: result.error && !result.verifyData
                    ? result.error
                    : undefined,
                }
              : c
          )
        );
      } catch {
        if (verifyRunRef.current !== runId) return;
        setCandidates((prev) =>
          prev.map((c, i) =>
            i === 0
              ? {
                  ...c,
                  verifying: false,
                  verifyData: {
                    verified: false,
                    confirmedCerts: [],
                    exportMarkets: "Unknown",
                    contactEmail: null,
                    highlight: "Could not verify — proceed with caution",
                  },
                  verifyError: "Verification request failed",
                }
              : c
          )
        );
      }
    },
    [product]
  );

  useEffect(() => {
    if (candidates.length === 0) return;
    const top = candidates[0];
    if (top.verifyData || top.verifying) return;
    const runId = ++verifyRunRef.current;
    verifyTopCandidate(top, runId);
  }, [candidates, verifyTopCandidate]);

  const runDiscovery = async () => {
    if (!product.trim()) {
      setError("Product is required");
      return;
    }

    setDiscovering(true);
    setError(null);
    clearResults();
    verifyRunRef.current += 1;

    try {
      const discoverRes = await fetch("/api/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, product, market, origin, certs }),
      });

      const discoverData = await discoverRes.json();
      if (discoverData.error) {
        setError(discoverData.error);
        return;
      }

      const found: DiscoveryCandidate[] = discoverData.candidates;
      setAiProvider(discoverData.provider ?? null);

      const enriched: EnrichedCandidate[] = found.map((c, i) => ({
        ...c,
        verifying: i === 0,
      }));
      setCandidates(enriched);

      if (found.length > 0) {
        const runId = ++verifyRunRef.current;
        verifyTopCandidate(found[0], runId);
      }
    } catch {
      setError("Discovery request failed. Check your connection and API keys.");
    } finally {
      setDiscovering(false);
    }
  };

  const saveLead = async (candidate: EnrichedCandidate, index: number) => {
    const key = `${candidate.name}-${index}`;
    setSavingId(key);
    setSaveMessage(null);

    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          name: candidate.name,
          country: candidate.country,
          website: candidate.website,
          certifications: candidate.certifications,
          moq: candidate.moq,
          score: candidate.score,
          scoreReason: candidate.scoreReason,
          contactHint: candidate.contactHint,
          verified: candidate.verifyData?.verified ?? false,
          confirmedCerts:
            candidate.verifyData?.confirmedCerts ?? candidate.certifications,
          exportMarkets: candidate.verifyData?.exportMarkets ?? "",
          contactEmail: candidate.verifyData?.contactEmail ?? null,
          highlight:
            candidate.verifyData?.highlight ?? candidate.scoreReason,
        }),
      });

      const data = await res.json();
      if (data.error) {
        setSaveMessage(data.error);
      } else {
        setSaveMessage(`${candidate.name} saved to pipeline.`);
      }
    } catch {
      setSaveMessage("Failed to save lead.");
    } finally {
      setSavingId(null);
    }
  };

  if (!ready) {
    return (
      <div className="eec-card flex items-center justify-center gap-3 py-16 text-slate-500">
        <Spinner className="h-6 w-6 text-eec-blue" />
        <span className="text-sm">Loading…</span>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-eec-navy">AI Lead Discovery</h1>
        <p className="mt-1 text-sm text-slate-500">
          {mode === "supplier"
            ? "Find manufacturers, exporters, and producers who supply the product."
            : "Find importers, distributors, and retailers who buy the product."}
        </p>
      </div>

      <div className="eec-card mb-8">
        <div className="mb-6 flex rounded-lg border border-eec-border p-1">
          <button
            type="button"
            onClick={() => {
              if (mode !== "supplier") {
                setMode("supplier");
                clearResults();
                setError(null);
              }
            }}
            className={`flex-1 rounded-md px-4 py-2.5 text-sm font-semibold transition-colors ${
              mode === "supplier"
                ? "bg-eec-navy text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Find Suppliers
          </button>
          <button
            type="button"
            onClick={() => {
              if (mode !== "buyer") {
                setMode("buyer");
                clearResults();
                setError(null);
              }
            }}
            className={`flex-1 rounded-md px-4 py-2.5 text-sm font-semibold transition-colors ${
              mode === "buyer"
                ? "bg-eec-navy text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Find Buyers
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="eec-label" htmlFor="product">
              Product *
            </label>
            <input
              id="product"
              className="eec-input"
              placeholder="e.g. Organic basmati rice"
              value={product}
              onChange={(e) => setProduct(e.target.value)}
            />
          </div>
          <div>
            <label className="eec-label" htmlFor="market">
              Target Market
            </label>
            <input
              id="market"
              className="eec-input"
              placeholder="e.g. UAE, Germany"
              value={market}
              onChange={(e) => setMarket(e.target.value)}
            />
          </div>
          <div>
            <label className="eec-label" htmlFor="origin">
              Origin Preference
            </label>
            <input
              id="origin"
              className="eec-input"
              placeholder="e.g. India, Vietnam"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
            />
          </div>
          <div>
            <label className="eec-label" htmlFor="certs">
              Required Certifications
            </label>
            <input
              id="certs"
              className="eec-input"
              placeholder="e.g. HACCP, ISO 22000, Organic"
              value={certs}
              onChange={(e) => setCerts(e.target.value)}
            />
          </div>
        </div>

        <div className="mt-6 flex items-center gap-4">
          <button
            type="button"
            onClick={runDiscovery}
            disabled={discovering}
            className="eec-btn-primary"
          >
            {discovering ? (
              <>
                <Spinner className="h-4 w-4" />
                Discovering…
              </>
            ) : (
              "Find & Verify"
            )}
          </button>
          <Link
            href="/pipeline"
            className="text-sm text-eec-blue hover:underline"
          >
            View pipeline →
          </Link>
        </div>
      </div>

      {error && <div className="eec-error-banner mb-6">{error}</div>}
      {saveMessage && (
        <div
          className={`mb-6 rounded-lg border px-4 py-3 text-sm ${
            saveMessage.includes("saved")
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-amber-200 bg-amber-50 text-amber-800"
          }`}
        >
          {saveMessage}
        </div>
      )}

      {discovering && candidates.length === 0 && (
        <div className="eec-card flex items-center justify-center gap-3 py-16 text-slate-500">
          <Spinner className="h-6 w-6 text-eec-blue" />
          <span className="text-sm">Searching global trade sources…</span>
        </div>
      )}

      {!discovering && candidates.length === 0 && !error && (
        <div className="eec-card py-16 text-center">
          <p className="text-lg font-medium text-slate-600">No results yet</p>
          <p className="mt-2 text-sm text-slate-400">
            Enter a product and click Find &amp; Verify to discover{" "}
            {mode === "supplier" ? "suppliers" : "buyers"}.
          </p>
        </div>
      )}

      {candidates.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            {candidates.length}{" "}
            {mode === "supplier" ? "suppliers" : "buyers"} · sorted by score
            {aiProvider && (
              <span className="ml-2 normal-case text-eec-teal">
                · via{" "}
                {aiProvider === "groq"
                  ? "Groq"
                  : aiProvider === "gemini"
                    ? "Gemini"
                    : "Claude"}
              </span>
            )}
          </h2>
          {candidates.map((candidate, index) => (
            <LeadCard
              key={`${candidate.name}-${index}`}
              candidate={candidate}
              mode={mode}
              product={product}
              market={market}
              isTop={index === 0}
              onSave={() => saveLead(candidate, index)}
              saving={savingId === `${candidate.name}-${index}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
