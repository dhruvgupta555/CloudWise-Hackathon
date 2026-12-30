"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Database,
  GitCompareArrows,
  Loader2,
  Trash2,
} from "lucide-react";
import { formatDateTime, formatInr } from "@/lib/format";
import type { SavedScenario } from "@/lib/types";

export default function ScenariosPage() {
  const router = useRouter();
  const [scenarios, setScenarios] = useState<SavedScenario[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/scenarios", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to fetch saved scenarios.");
        setScenarios([]);
      } else {
        setScenarios(data.scenarios || []);
      }
    } catch {
      setError("Network error while loading scenarios.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/scenarios/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setScenarios((prev) => prev.filter((s) => s.id !== id));
        setSelectedIds((prev) => prev.filter((x) => x !== id));
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Database className="h-6 w-6 text-blue-600" />
            Saved Cloud Scenarios
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Persisted in PostgreSQL (Neon / Supabase). Open any shareable URL or select two
            scenarios to compare side-by-side.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {selectedIds.length === 2 && (
            <button
              type="button"
              onClick={() =>
                router.push(
                  `/compare?a=${encodeURIComponent(selectedIds[0])}&b=${encodeURIComponent(selectedIds[1])}`,
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer shadow-sm"
            >
              <GitCompareArrows className="h-4 w-4" />
              Compare Selected (2)
            </button>
          )}
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 shadow-sm"
          >
            New Scenario
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {loading && (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading scenarios from cloud database…
        </div>
      )}

      {!loading && error && (
        <div className="bg-amber-50 rounded-2xl border border-amber-200 p-6 text-sm text-amber-900 space-y-2">
          <div className="font-semibold flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-amber-600" />
            Database Connection Required
          </div>
          <p className="text-xs text-amber-800">{error}</p>
          <p className="text-xs text-amber-700">
            Add your free Neon or Supabase PostgreSQL connection string as{" "}
            <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono">
              DATABASE_URL
            </code>{" "}
            in Vercel (or <code className="font-mono">.env.local</code>) and redeploy. The
            table and 2 sample scenarios auto-initialize on first request.
          </p>
        </div>
      )}

      {!loading && !error && scenarios.length === 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
          <p className="text-sm text-slate-600">No saved scenarios yet.</p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
          >
            Create your first scenario
          </Link>
        </div>
      )}

      {!loading && !error && scenarios.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {scenarios.map((s) => {
            const checked = selectedIds.includes(s.id);
            const rec = s.estimate.recommendation;
            return (
              <div
                key={s.id}
                className={`bg-white rounded-2xl border p-5 shadow-sm flex flex-col justify-between gap-4 transition ${
                  checked
                    ? "border-indigo-500 ring-2 ring-indigo-100"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-500 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelect(s.id)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      Select to compare
                    </label>
                    <button
                      type="button"
                      onClick={() => handleDelete(s.id)}
                      disabled={deletingId === s.id}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                      title="Delete scenario"
                    >
                      {deletingId === s.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  <div>
                    <Link
                      href={`/scenario/${encodeURIComponent(s.id)}`}
                      className="font-bold text-slate-900 hover:text-blue-700 transition text-base"
                    >
                      {s.title}
                    </Link>
                    {s.description && (
                      <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                        {s.description}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-semibold">
                      {rec.serviceModel}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                      {rec.deploymentModel}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-mono font-semibold">
                      {formatInr(rec.cheapestCloudOption.totalMonthlyInr)}/mo
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>{formatDateTime(s.createdAt)}</span>
                  <Link
                    href={`/scenario/${encodeURIComponent(s.id)}`}
                    className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-800"
                  >
                    Open
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
