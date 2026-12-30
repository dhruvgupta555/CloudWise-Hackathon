"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertCircle, GitCompareArrows, Loader2 } from "lucide-react";
import { formatCompactInr, formatInr, formatPercent } from "@/lib/format";
import type { SavedScenario } from "@/lib/types";

function CompareInner() {
  const searchParams = useSearchParams();
  const [scenarios, setScenarios] = useState<SavedScenario[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [idA, setIdA] = useState<string>(searchParams.get("a") || "");
  const [idB, setIdB] = useState<string>(searchParams.get("b") || "");

  useEffect(() => {
    let active = true;
    fetch("/api/scenarios", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error || "Unable to load saved scenarios.");
          return;
        }
        const list: SavedScenario[] = data.scenarios || [];
        setScenarios(list);
        if (!idA && list[0]) setIdA(list[0].id);
        if (!idB && list[1]) setIdB(list[1].id);
      })
      .catch(() => active && setError("Network error while loading scenarios."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scenarioA = scenarios.find((s) => s.id === idA) || null;
  const scenarioB = scenarios.find((s) => s.id === idB) || null;

  const chartData = useMemo(() => {
    if (!scenarioA || !scenarioB) return [];
    return scenarioA.estimate.costComparison.map((rowA) => {
      const rowB = scenarioB.estimate.costComparison.find((r) => r.id === rowA.id);
      return {
        name: rowA.label.replace(" (Bonus)", "").replace(" (40% off)", ""),
        [scenarioA.title]: Math.round(rowA.totalMonthlyInr),
        [scenarioB.title]: Math.round(rowB?.totalMonthlyInr ?? 0),
      };
    });
  }, [scenarioA, scenarioB]);

  function diffBadge(a: number, b: number, lowerIsBetter = true) {
    const diff = b - a;
    if (Math.abs(diff) < 0.01) return <span className="text-slate-400">Same</span>;
    const good = lowerIsBetter ? diff < 0 : diff > 0;
    return (
      <span
        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold font-mono ${
          good ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
        }`}
      >
        {diff > 0 ? "+" : ""}
        {formatInr(diff)}
      </span>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <GitCompareArrows className="h-6 w-6 text-indigo-600" />
          Side-by-Side Scenario Comparison
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Pick any two saved cloud scenarios to compare recommendations, monthly costs,
          elasticity waste, SLA breach hours, and break-even timelines.
        </p>
      </div>

      {loading && (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading scenarios…
        </div>
      )}

      {!loading && error && (
        <div className="bg-amber-50 rounded-2xl border border-amber-200 p-6 text-sm text-amber-900 flex items-start gap-2">
          <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Cannot load scenarios</div>
            <p className="text-xs mt-1">{error}</p>
          </div>
        </div>
      )}

      {!loading && !error && scenarios.length < 2 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <p className="text-sm text-slate-600">
            Save at least two scenarios to compare them side-by-side.
          </p>
          <Link
            href="/"
            className="inline-flex px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
          >
            Go to Advisor
          </Link>
        </div>
      )}

      {!loading && !error && scenarios.length >= 2 && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div>
              <label className="block text-xs font-semibold text-blue-700 mb-1">
                Scenario A (Baseline)
              </label>
              <select
                value={idA}
                onChange={(e) => setIdA(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {scenarios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-violet-700 mb-1">
                Scenario B (Comparison)
              </label>
              <select
                value={idB}
                onChange={(e) => setIdB(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-violet-500"
              >
                {scenarios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {scenarioA && scenarioB && (
            <>
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                      <th className="py-2.5 pr-4 font-semibold">Metric</th>
                      <th className="py-2.5 px-3 font-semibold text-blue-700">
                        <Link
                          href={`/scenario/${encodeURIComponent(scenarioA.id)}`}
                          className="hover:underline"
                        >
                          {scenarioA.title}
                        </Link>
                      </th>
                      <th className="py-2.5 px-3 font-semibold text-violet-700">
                        <Link
                          href={`/scenario/${encodeURIComponent(scenarioB.id)}`}
                          className="hover:underline"
                        >
                          {scenarioB.title}
                        </Link>
                      </th>
                      <th className="py-2.5 pl-3 font-semibold text-right">B − A</th>
                    </tr>
                  </thead>
                  <tbody className="text-xs">
                    <tr className="border-b border-slate-100">
                      <td className="py-2.5 pr-4 font-medium text-slate-700">
                        Recommendation
                      </td>
                      <td className="py-2.5 px-3 font-semibold">
                        {scenarioA.estimate.recommendation.serviceModel} /{" "}
                        {scenarioA.estimate.recommendation.deploymentModel}
                      </td>
                      <td className="py-2.5 px-3 font-semibold">
                        {scenarioB.estimate.recommendation.serviceModel} /{" "}
                        {scenarioB.estimate.recommendation.deploymentModel}
                      </td>
                      <td className="py-2.5 pl-3 text-right text-slate-400">—</td>
                    </tr>
                    <tr className="border-b border-slate-100">
                      <td className="py-2.5 pr-4 font-medium text-slate-700">Users</td>
                      <td className="py-2.5 px-3 font-mono">
                        {scenarioA.workload.users.toLocaleString("en-IN")}
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {scenarioB.workload.users.toLocaleString("en-IN")}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono text-slate-600">
                        {scenarioB.workload.users - scenarioA.workload.users > 0 ? "+" : ""}
                        {(
                          scenarioB.workload.users - scenarioA.workload.users
                        ).toLocaleString("en-IN")}
                      </td>
                    </tr>
                    <tr className="border-b border-slate-100">
                      <td className="py-2.5 pr-4 font-medium text-slate-700">
                        Peak Traffic (req/s)
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {scenarioA.estimate.workloadSummary.peakRps} req/s
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {scenarioB.estimate.workloadSummary.peakRps} req/s
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono text-slate-600">
                        {(
                          scenarioB.estimate.workloadSummary.peakRps -
                          scenarioA.estimate.workloadSummary.peakRps
                        ).toFixed(0)}
                      </td>
                    </tr>
                    <tr className="border-b border-slate-100">
                      <td className="py-2.5 pr-4 font-medium text-slate-700">
                        Lowest Cloud Cost / mo
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold">
                        {formatInr(
                          scenarioA.estimate.recommendation.cheapestCloudOption
                            .totalMonthlyInr,
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold">
                        {formatInr(
                          scenarioB.estimate.recommendation.cheapestCloudOption
                            .totalMonthlyInr,
                        )}
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        {diffBadge(
                          scenarioA.estimate.recommendation.cheapestCloudOption
                            .totalMonthlyInr,
                          scenarioB.estimate.recommendation.cheapestCloudOption
                            .totalMonthlyInr,
                        )}
                      </td>
                    </tr>
                    <tr className="border-b border-slate-100">
                      <td className="py-2.5 pr-4 font-medium text-slate-700">
                        Over-Provisioning Waste
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {formatPercent(
                          scenarioA.estimate.elasticityIaas.overProvisioningWastePercent,
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {formatPercent(
                          scenarioB.estimate.elasticityIaas.overProvisioningWastePercent,
                        )}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono text-slate-600">
                        {(
                          scenarioB.estimate.elasticityIaas.overProvisioningWastePercent -
                          scenarioA.estimate.elasticityIaas.overProvisioningWastePercent
                        ).toFixed(1)}
                        %
                      </td>
                    </tr>
                    <tr className="border-b border-slate-100">
                      <td className="py-2.5 pr-4 font-medium text-slate-700">
                        SLA Breach Hours
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {scenarioA.estimate.elasticityIaas.slaBreachCount} hrs
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {scenarioB.estimate.elasticityIaas.slaBreachCount} hrs
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono text-slate-600">
                        {scenarioB.estimate.elasticityIaas.slaBreachCount -
                          scenarioA.estimate.elasticityIaas.slaBreachCount}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-medium text-slate-700">
                        On-Premise Break-Even
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {scenarioA.estimate.breakEven.breakEvenMonth
                          ? `Month ${scenarioA.estimate.breakEven.breakEvenMonth}`
                          : "Never"}
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {scenarioB.estimate.breakEven.breakEvenMonth
                          ? `Month ${scenarioB.estimate.breakEven.breakEvenMonth}`
                          : "Never"}
                      </td>
                      <td className="py-2.5 pl-3 text-right text-slate-400">—</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <h2 className="text-base font-semibold text-slate-900 mb-3">
                  Monthly Total Cost Comparison (Side-by-Side)
                </h2>
                <div className="h-80 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 10, right: 16, left: 8, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 11, fill: "#475569" }}
                        interval={0}
                        angle={-10}
                        textAnchor="end"
                        height={46}
                      />
                      <YAxis
                        tickFormatter={(v) => formatCompactInr(Number(v))}
                        tick={{ fontSize: 11, fill: "#475569" }}
                        width={68}
                      />
                      <Tooltip
                        formatter={(value, name) => [formatInr(Number(value)), String(name)]}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar dataKey={scenarioA.title} fill="#2563eb" radius={[5, 5, 0, 0]} />
                      <Bar dataKey={scenarioB.title} fill="#7c3aed" radius={[5, 5, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense
      fallback={
        <div className="bg-white rounded-2xl border border-slate-200 p-12 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading comparator…
        </div>
      }
    >
      <CompareInner />
    </Suspense>
  );
}
