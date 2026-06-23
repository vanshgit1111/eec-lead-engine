"use client";

import { useCallback, useEffect, useState } from "react";
import type { LeadMode } from "@/lib/types";
import { displayWebsite, formatWebsiteHref, scoreBadgeClass, websiteLinkIsSearchFallback } from "@/lib/types";

interface PipelineLead {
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

function TableSkeleton() {
  return (
    <div className="eec-card animate-pulse overflow-hidden p-0">
      <div className="border-b border-eec-border bg-slate-50 px-4 py-3">
        <div className="h-4 w-48 rounded bg-slate-200" />
      </div>
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="flex gap-4 border-b border-eec-border px-4 py-4 last:border-0"
        >
          <div className="h-4 w-8 rounded bg-slate-200" />
          <div className="h-4 flex-1 rounded bg-slate-200" />
          <div className="h-4 w-24 rounded bg-slate-200" />
          <div className="h-4 w-16 rounded bg-slate-200" />
        </div>
      ))}
    </div>
  );
}

export default function PipelinePage() {
  const [leads, setLeads] = useState<PipelineLead[]>([]);
  const [filter, setFilter] = useState<LeadMode | "all">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notionConfigured, setNotionConfigured] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [pushing, setPushing] = useState(false);

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = filter !== "all" ? `?mode=${filter}` : "";
      const res = await fetch(`/api/leads${query}`);
      const data = await res.json();
      if (data.error) {
        setError(data.error);
      } else {
        setLeads(data.leads);
      }
    } catch {
      setError("Failed to load pipeline");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  useEffect(() => {
    fetch("/api/leads/notion-status")
      .then((r) => r.json())
      .then((d) => setNotionConfigured(Boolean(d.configured)))
      .catch(() => setNotionConfigured(false));
  }, []);

  const deleteLead = async (id: number) => {
    try {
      const res = await fetch(`/api/leads?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.error) {
        setActionMessage(data.error);
      } else {
        setLeads((prev) => prev.filter((l) => l.id !== id));
        setSelected((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }
    } catch {
      setActionMessage("Failed to delete lead");
    }
  };

  const downloadExport = (type: "csv" | "xlsx") => {
    const query = filter !== "all" ? `?mode=${filter}` : "";
    window.open(`/api/export/${type}${query}`, "_blank");
  };

  const pushToNotion = async () => {
    setPushing(true);
    setActionMessage(null);
    try {
      const ids =
        selected.size > 0 ? Array.from(selected) : leads.map((l) => l.id);
      const res = await fetch("/api/export/notion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      const data = await res.json();
      if (data.error) {
        setActionMessage(data.error);
      } else {
        setActionMessage(
          `Pushed ${data.pushed} of ${data.total} leads to Notion.`
        );
      }
    } catch {
      setActionMessage("Notion push failed");
    } finally {
      setPushing(false);
    }
  };

  const toggleSelect = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selected.size === leads.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(leads.map((l) => l.id)));
    }
  };

  return (
    <div>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-eec-navy">Lead Pipeline</h1>
          <p className="mt-1 text-sm text-slate-500">
            Saved {filter === "all" ? "suppliers and buyers" : `${filter}s`}{" "}
            with deduplication by domain.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => downloadExport("csv")}
            className="eec-btn-secondary"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => downloadExport("xlsx")}
            className="eec-btn-secondary"
          >
            Export XLSX
          </button>
          {notionConfigured && (
            <button
              type="button"
              onClick={pushToNotion}
              disabled={pushing || leads.length === 0}
              className="eec-btn-teal"
            >
              {pushing ? (
                <>
                  <Spinner className="h-4 w-4" /> Pushing…
                </>
              ) : (
                "Push to Notion"
              )}
            </button>
          )}
        </div>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Filter:
        </span>
        {(["all", "supplier", "buyer"] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-full px-3 py-1 text-sm font-medium transition-colors ${
              filter === f
                ? "bg-eec-navy text-white"
                : "bg-white text-slate-600 ring-1 ring-eec-border hover:ring-eec-blue"
            }`}
          >
            {f === "all" ? "All" : f === "supplier" ? "Suppliers" : "Buyers"}
          </button>
        ))}
        <span className="ml-auto text-sm text-slate-400">
          {leads.length} lead{leads.length !== 1 ? "s" : ""}
        </span>
      </div>

      {error && <div className="eec-error-banner mb-6">{error}</div>}
      {actionMessage && (
        <div className="mb-6 rounded-lg border border-eec-border bg-slate-50 px-4 py-3 text-sm text-slate-700">
          {actionMessage}
        </div>
      )}

      {loading ? (
        <TableSkeleton />
      ) : leads.length === 0 ? (
        <div className="eec-card py-16 text-center">
          <p className="text-lg font-medium text-slate-600">
            Pipeline is empty
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Save leads from the Discovery page to build your pipeline.
          </p>
        </div>
      ) : (
        <div className="eec-card overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className="border-b border-eec-border bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={
                        leads.length > 0 && selected.size === leads.length
                      }
                      onChange={toggleAll}
                      className="rounded border-slate-300"
                    />
                  </th>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Country</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Verified</th>
                  <th className="px-4 py-3">Highlight</th>
                  <th className="px-4 py-3">Saved</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr
                    key={lead.id}
                    className="border-b border-eec-border last:border-0 hover:bg-slate-50/50"
                  >
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selected.has(lead.id)}
                        onChange={() => toggleSelect(lead.id)}
                        className="rounded border-slate-300"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-eec-navy">{lead.name}</p>
                      <a
                        href={formatWebsiteHref(lead.website, lead.name)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={
                          websiteLinkIsSearchFallback(lead.website, lead.name)
                            ? "text-xs text-amber-600 hover:underline"
                            : "text-xs text-eec-blue hover:underline"
                        }
                        title={
                          websiteLinkIsSearchFallback(lead.website, lead.name)
                            ? "Invalid or unreachable domain — opens Google search"
                            : undefined
                        }
                      >
                        {websiteLinkIsSearchFallback(lead.website, lead.name)
                          ? `Search: ${lead.name}`
                          : displayWebsite(lead.website)}
                      </a>
                    </td>
                    <td className="px-4 py-3 capitalize text-slate-600">
                      {lead.mode}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{lead.country}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 text-xs font-bold ${scoreBadgeClass(lead.score)}`}
                      >
                        {lead.score}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {lead.verified ? (
                        <span className="text-emerald-600">✓</span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-3 text-slate-600">
                      {lead.highlight || lead.score_reason}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-400">
                      {new Date(lead.saved_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => deleteLead(lead.id)}
                        className="text-xs font-medium text-red-500 hover:text-red-700"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
