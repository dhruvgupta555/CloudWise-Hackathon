"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertCircle,
  BookmarkPlus,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  SlidersHorizontal,
  Sparkles,
  Wand2,
} from "lucide-react";
import { runCloudWiseEstimate } from "@/lib/engine";
import { DEFAULT_WORKLOAD, WORKLOAD_TEMPLATES } from "@/lib/templates";
import type { WorkloadInput } from "@/lib/types";
import { EstimateReport } from "./EstimateReport";

export function AdvisorWorkspace() {
  const [workload, setWorkload] = useState<WorkloadInput>(DEFAULT_WORKLOAD);
  const [activeTemplateId, setActiveTemplateId] = useState<string>("food-delivery");
  const [validationError, setValidationError] = useState<string | null>(null);

  // Save scenario state
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedLink, setSavedLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // AI natural-language filler state
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const estimate = useMemo(() => {
    try {
      return runCloudWiseEstimate(workload);
    } catch {
      return null;
    }
  }, [workload]);

  function applyTemplate(templateId: string) {
    const tpl = WORKLOAD_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setActiveTemplateId(templateId);
    setWorkload({
      ...tpl.workload,
      trafficCurve: [...tpl.workload.trafficCurve],
    });
    setValidationError(null);
    setSaveError(null);
    setSavedLink(null);
  }

  function updateHourTraffic(hour: number, raw: string) {
    const num = raw === "" ? 0 : Number(raw);
    if (!Number.isFinite(num) || num < 0) return;
    setActiveTemplateId("custom");
    setWorkload((prev) => {
      const next = [...prev.trafficCurve];
      next[hour] = Math.min(100_000, Math.round(num));
      return { ...prev, trafficCurve: next };
    });
  }

  function scaleCurve(factor: number) {
    setActiveTemplateId("custom");
    setWorkload((prev) => ({
      ...prev,
      trafficCurve: prev.trafficCurve.map((v) =>
        Math.min(100_000, Math.max(0, Math.round(v * factor))),
      ),
    }));
  }

  function flattenCurve() {
    const avg =
      workload.trafficCurve.reduce((a, b) => a + b, 0) / workload.trafficCurve.length;
    setActiveTemplateId("custom");
    setWorkload((prev) => ({
      ...prev,
      trafficCurve: Array(24).fill(Math.max(10, Math.round(avg))),
    }));
  }

  async function handleAiParse() {
    if (aiPrompt.trim().length < 5) {
      setAiError("Enter at least a short sentence describing users, traffic, and needs.");
      return;
    }
    setAiLoading(true);
    setAiError(null);
    setAiStatus(null);
    try {
      const res = await fetch("/api/parse-workload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || "Could not parse workload description.");
        return;
      }
      setWorkload(data.workload);
      setActiveTemplateId("custom");
      setSavedLink(null);
      setAiStatus(
        data.parser === "huggingface"
          ? `Filled via Hugging Face (${data.model})`
          : "Filled via built-in NLP rules (zero-cost mode)",
      );
    } catch {
      setAiError("Network error while parsing workload description.");
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSaveScenario() {
    if (!workload.name.trim()) {
      setValidationError("Please enter a scenario name before saving.");
      return;
    }
    setValidationError(null);
    setSaveError(null);
    setSaving(true);
    setSavedLink(null);
    try {
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: workload.name.trim(),
          description: `${workload.users} users · ${workload.storageGb} GB storage · ${workload.dataOutGb} GB egress`,
          workload,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveError(data.error || "Failed to save scenario.");
        return;
      }
      setSavedLink(data.sharePath);
    } catch {
      setSaveError("Network error while saving scenario.");
    } finally {
      setSaving(false);
    }
  }

  async function copyShareLink() {
    if (!savedLink) return;
    const absolute = `${window.location.origin}${savedLink}`;
    await navigator.clipboard.writeText(absolute);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const peakRps = Math.max(...workload.trafficCurve, 1);

  return (
    <div className="space-y-6">
      {/* Page Title & Templates */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Service-Model & Cloud Cost Advisor
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Compare IaaS, PaaS, SaaS, and On-Premise on the fictional{" "}
            <span className="font-semibold text-slate-800">ABES Cloud</span> rate card, and
            simulate 24-hour elastic scaling.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {WORKLOAD_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => applyTemplate(tpl.id)}
              title={tpl.description}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition border cursor-pointer ${
                activeTemplateId === tpl.id
                  ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                  : "bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50/60"
              }`}
            >
              {tpl.label}
              <span
                className={`ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] ${
                  activeTemplateId === tpl.id
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {tpl.badge}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Optional AI Plain-English Workload Filler */}
      <div className="rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/80 via-white to-blue-50/80 p-4 shadow-sm">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
          <div className="flex items-center gap-2 shrink-0 text-indigo-800">
            <div className="h-8 w-8 rounded-lg bg-indigo-100 flex items-center justify-center">
              <Wand2 className="h-4 w-4 text-indigo-700" />
            </div>
            <div>
              <div className="text-xs font-bold leading-tight">AI Workload Filler</div>
              <div className="text-[10px] text-indigo-600">Optional Bonus · Free</div>
            </div>
          </div>

          <input
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleAiParse();
            }}
            placeholder='Try: "College exam portal for 3000 students, peak 750 req/s, 2 TB storage, OS control, data must stay on campus"'
            className="flex-1 rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
          />

          <button
            type="button"
            onClick={handleAiParse}
            disabled={aiLoading}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-60 transition cursor-pointer shrink-0"
          >
            {aiLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            Auto-fill Form
          </button>
        </div>
        {aiStatus && (
          <p className="text-[11px] text-emerald-700 mt-2 font-medium">✓ {aiStatus}</p>
        )}
        {aiError && <p className="text-[11px] text-rose-600 mt-2 font-medium">{aiError}</p>}
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Workload Form */}
        <section className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-5 lg:sticky lg:top-20">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-blue-600" />
              Workload Profile
            </h2>
            <span className="text-[11px] text-slate-400 font-medium">Live preview</span>
          </div>

          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Scenario Name
              </label>
              <input
                type="text"
                value={workload.name}
                onChange={(e) => setWorkload((p) => ({ ...p, name: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="e.g. ABES Incubation SaaS"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Active Users
                </label>
                <input
                  type="number"
                  min={1}
                  max={1_000_000}
                  value={workload.users}
                  onChange={(e) =>
                    setWorkload((p) => ({
                      ...p,
                      users: Math.max(1, Math.round(Number(e.target.value) || 1)),
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  IaaS VM Size
                </label>
                <select
                  value={workload.vmSize ?? "auto"}
                  onChange={(e) =>
                    setWorkload((p) => ({
                      ...p,
                      vmSize: e.target.value as WorkloadInput["vmSize"],
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="auto">Auto (Cheapest)</option>
                  <option value="small">Small (100 req/s)</option>
                  <option value="medium">Medium (200 req/s)</option>
                  <option value="large">Large (400 req/s)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Storage (GB)
                </label>
                <input
                  type="number"
                  min={0}
                  value={workload.storageGb}
                  onChange={(e) =>
                    setWorkload((p) => ({
                      ...p,
                      storageGb: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Data-Out (GB/mo)
                </label>
                <input
                  type="number"
                  min={0}
                  value={workload.dataOutGb}
                  onChange={(e) =>
                    setWorkload((p) => ({
                      ...p,
                      dataOutGb: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Constraint Toggles */}
            <div className="space-y-2 pt-1">
              <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={workload.needsOsControl}
                  onChange={(e) =>
                    setWorkload((p) => ({ ...p, needsOsControl: e.target.checked }))
                  }
                  className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <div className="text-xs">
                  <div className="font-semibold text-slate-800">
                    OS-level control required
                  </div>
                  <div className="text-slate-500">
                    Custom kernel, daemons, or root access (forces IaaS)
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={workload.dataMustStayOnCampus}
                  onChange={(e) =>
                    setWorkload((p) => ({
                      ...p,
                      dataMustStayOnCampus: e.target.checked,
                    }))
                  }
                  className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <div className="text-xs">
                  <div className="font-semibold text-slate-800">
                    Data must stay on campus
                  </div>
                  <div className="text-slate-500">
                    Residency rule leads to Private or Hybrid cloud
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(workload.isCommunityWorkload)}
                  onChange={(e) =>
                    setWorkload((p) => ({
                      ...p,
                      isCommunityWorkload: e.target.checked,
                    }))
                  }
                  className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <div className="text-xs">
                  <div className="font-semibold text-slate-800">
                    Shared college consortium
                  </div>
                  <div className="text-slate-500">
                    Enables Community cloud recommendation
                  </div>
                </div>
              </label>
            </div>
          </div>

          {/* 24-Hour Traffic Curve Editor */}
          <div className="pt-3 border-t border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-800">
                24-Hour Traffic Curve (req/s)
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => scaleCurve(1.5)}
                  className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-semibold text-slate-700 cursor-pointer"
                >
                  ×1.5
                </button>
                <button
                  type="button"
                  onClick={() => scaleCurve(0.5)}
                  className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-semibold text-slate-700 cursor-pointer"
                >
                  ×0.5
                </button>
                <button
                  type="button"
                  onClick={flattenCurve}
                  className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-semibold text-slate-700 cursor-pointer"
                >
                  Flatten
                </button>
              </div>
            </div>

            {/* Mini Sparkline */}
            <div className="h-12 flex items-end gap-[2px] px-1 pt-1 bg-slate-50 rounded-lg border border-slate-100">
              {workload.trafficCurve.map((val, h) => {
                const heightPct = Math.max(6, Math.round((val / peakRps) * 100));
                return (
                  <div
                    key={h}
                    title={`${String(h).padStart(2, "0")}:00 → ${val} req/s`}
                    className="flex-1 bg-blue-500/80 hover:bg-blue-600 rounded-t-[2px] transition-all"
                    style={{ height: `${heightPct}%` }}
                  />
                );
              })}
            </div>

            <div className="grid grid-cols-4 gap-1.5 max-h-56 overflow-y-auto pr-1">
              {workload.trafficCurve.map((val, h) => (
                <label
                  key={h}
                  className="flex flex-col rounded-lg border border-slate-200 bg-slate-50/70 px-1.5 py-1"
                >
                  <span className="text-[10px] font-mono text-slate-500">
                    {String(h).padStart(2, "0")}h
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100_000}
                    value={val}
                    onChange={(e) => updateHourTraffic(h, e.target.value)}
                    className="w-full bg-transparent text-xs font-mono font-semibold text-slate-800 focus:outline-none"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Save Scenario Feedback */}
          {validationError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{validationError}</span>
            </div>
          )}

          {saveError && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{saveError}</span>
            </div>
          )}

          {savedLink && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 space-y-2">
              <div className="font-semibold flex items-center gap-1.5">
                <Check className="h-4 w-4" />
                Saved to cloud database!
              </div>
              <div className="flex items-center gap-1.5">
                <Link
                  href={savedLink}
                  className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                >
                  Open Share URL
                  <ExternalLink className="h-3 w-3" />
                </Link>
                <button
                  type="button"
                  onClick={copyShareLink}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 font-semibold hover:bg-emerald-100 cursor-pointer"
                >
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleSaveScenario}
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 transition cursor-pointer shadow-sm"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <BookmarkPlus className="h-4 w-4" />
            )}
            Save & Get Shareable URL
          </button>
        </section>

        {/* Right: Report & Charts */}
        <section className="lg:col-span-8">
          {estimate ? (
            <EstimateReport
              title={workload.name}
              workload={workload}
              estimate={estimate}
              shareUrl={
                savedLink && typeof window !== "undefined"
                  ? `${window.location.origin}${savedLink}`
                  : undefined
              }
            />
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              Adjust your workload values to generate an estimate.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
