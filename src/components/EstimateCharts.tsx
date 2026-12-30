"use client";

import { useState } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, Sparkles, TrendingDown } from "lucide-react";
import { formatCompactInr, formatInr, formatPercent } from "@/lib/format";
import type { EstimateResult } from "@/lib/types";

interface Props {
  estimate: EstimateResult;
}

export function CostComparisonChart({ estimate }: Props) {
  const data = estimate.costComparison.map((c) => ({
    name: c.label.replace(" (Bonus)", "").replace(" (40% off)", ""),
    Compute: Math.round(c.computeMonthlyInr),
    Storage: Math.round(c.storageMonthlyInr),
    Transfer: Math.round(c.transferMonthlyInr),
    Total: Math.round(c.totalMonthlyInr),
  }));

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Monthly Cost Comparison (30 Days)
          </h3>
          <p className="text-xs text-slate-500">
            Compute, storage (₹2/GB-mo), and data transfer out (₹5/GB) stacked separately
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100">
          Selected VM: {estimate.selectedVmSize.toUpperCase()}
        </span>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 10, right: 12, left: 6, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 11, fill: "#475569" }}
              interval={0}
              angle={-12}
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
              contentStyle={{
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
                fontSize: "12px",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <Bar dataKey="Compute" stackId="a" fill="#2563eb" radius={[0, 0, 0, 0]} />
            <Bar dataKey="Storage" stackId="a" fill="#0d9488" radius={[0, 0, 0, 0]} />
            <Bar dataKey="Transfer" stackId="a" fill="#f59e0b" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500 text-left">
              <th className="py-2 pr-3 font-semibold">Option</th>
              <th className="py-2 px-2 font-semibold">Model</th>
              <th className="py-2 px-2 font-semibold text-right">Compute</th>
              <th className="py-2 px-2 font-semibold text-right">Storage</th>
              <th className="py-2 px-2 font-semibold text-right">Transfer</th>
              <th className="py-2 pl-2 font-semibold text-right">Total / mo</th>
            </tr>
          </thead>
          <tbody>
            {estimate.costComparison.map((row) => {
              const isCheapestCloud =
                row.id === estimate.recommendation.cheapestCloudOption.id;
              return (
                <tr
                  key={row.id}
                  className={`border-b border-slate-100 last:border-0 ${
                    isCheapestCloud ? "bg-emerald-50/70" : "hover:bg-slate-50"
                  }`}
                >
                  <td className="py-2.5 pr-3">
                    <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                      {row.label}
                      {isCheapestCloud && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-semibold">
                          Lowest Cloud
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">{row.subtitle}</div>
                  </td>
                  <td className="py-2.5 px-2">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                      {row.serviceModel}
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-slate-700">
                    {formatInr(row.computeMonthlyInr)}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-slate-700">
                    {formatInr(row.storageMonthlyInr)}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-slate-700">
                    {formatInr(row.transferMonthlyInr)}
                  </td>
                  <td className="py-2.5 pl-2 text-right font-mono font-bold text-slate-900">
                    {formatInr(row.totalMonthlyInr)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ElasticitySimulatorChart({ estimate }: Props) {
  const [mode, setMode] = useState<"iaas" | "paas">("iaas");
  const sim = mode === "iaas" ? estimate.elasticityIaas : estimate.elasticityPaas;

  const breachPoints = sim.hourly.filter((p) => p.slaBreach);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            24-Hour Elasticity Simulator
          </h3>
          <p className="text-xs text-slate-500">
            {sim.unitLabel} · Effective cap{" "}
            <span className="font-semibold text-slate-700">
              {sim.effectiveCapacityRps} req/s
            </span>{" "}
            ({Math.round(sim.targetUtilisation * 100)}% of {sim.unitCapacityRps}) · Min{" "}
            {sim.minInstances} · Scale-up delay {sim.scaleUpDelayHours} hr
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => setMode("iaas")}
            className={`px-3 py-1.5 rounded-md transition cursor-pointer ${
              mode === "iaas"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            IaaS ({estimate.selectedVmSize.toUpperCase()})
          </button>
          <button
            type="button"
            onClick={() => setMode("paas")}
            className={`px-3 py-1.5 rounded-md transition cursor-pointer ${
              mode === "paas"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            PaaS (150 req/s)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <div className="rounded-xl bg-amber-50 border border-amber-200/70 px-3.5 py-2.5">
          <div className="text-[11px] font-medium text-amber-700">
            Fixed-Peak Over-Provisioning Waste
          </div>
          <div className="text-xl font-bold text-amber-900">
            {formatPercent(sim.overProvisioningWastePercent)}
          </div>
          <div className="text-[11px] text-amber-700">
            {sim.totalNeededInstanceHoursPerDay} vs {sim.totalFixedInstanceHoursPerDay}{" "}
            inst-hrs/day
          </div>
        </div>

        <div className="rounded-xl bg-emerald-50 border border-emerald-200/70 px-3.5 py-2.5">
          <div className="text-[11px] font-medium text-emerald-700">
            Money Saved by Scaling (30d)
          </div>
          <div className="text-xl font-bold text-emerald-900">
            {formatInr(sim.monthlySavedByScalingInr)}
          </div>
          <div className="text-[11px] text-emerald-700">
            {formatInr(sim.dailyCostFixedInr - sim.dailyCostElasticInr)}/day saved vs peak
          </div>
        </div>

        <div
          className={`rounded-xl border px-3.5 py-2.5 ${
            sim.slaBreachCount > 0
              ? "bg-rose-50 border-rose-200/80"
              : "bg-slate-50 border-slate-200"
          }`}
        >
          <div
            className={`text-[11px] font-medium flex items-center gap-1 ${
              sim.slaBreachCount > 0 ? "text-rose-700" : "text-slate-600"
            }`}
          >
            {sim.slaBreachCount > 0 && <AlertTriangle className="h-3.5 w-3.5" />}
            SLA Breach Hours ({sim.scaleUpDelayHours}h delay)
          </div>
          <div
            className={`text-xl font-bold ${
              sim.slaBreachCount > 0 ? "text-rose-900" : "text-slate-800"
            }`}
          >
            {sim.slaBreachCount} {sim.slaBreachCount === 1 ? "hour" : "hours"}
          </div>
          <div
            className={`text-[11px] truncate ${
              sim.slaBreachCount > 0 ? "text-rose-700" : "text-slate-500"
            }`}
          >
            {sim.slaBreachCount > 0
              ? sim.slaBreachHours.map((h) => `${String(h).padStart(2, "0")}:00`).join(", ")
              : "No scale-up breaches detected"}
          </div>
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={sim.hourly}
            margin={{ top: 12, right: 12, left: 0, bottom: 5 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#475569" }} />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 11, fill: "#475569" }}
              label={{
                value: "Instances",
                angle: -90,
                position: "insideLeft",
                style: { fontSize: 11, fill: "#64748b" },
              }}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const pt = payload[0].payload;
                return (
                  <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-lg text-xs space-y-1">
                    <div className="font-bold text-slate-900">
                      Hour {pt.label} · {pt.rps} req/s
                    </div>
                    <div className="text-blue-700">
                      Needed: <span className="font-semibold">{pt.instancesNeeded}</span>{" "}
                      instances
                    </div>
                    <div className="text-teal-700">
                      Serving (after delay):{" "}
                      <span className="font-semibold">{pt.servingInstances}</span>
                    </div>
                    <div className="text-slate-500">
                      Fixed Peak: <span className="font-semibold">{pt.fixedPeakInstances}</span>
                    </div>
                    {pt.slaBreach && (
                      <div className="text-rose-700 font-semibold pt-0.5">
                        SLA BREACH: short by {pt.shortfallInstances} instance(s)
                      </div>
                    )}
                  </div>
                );
              }}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <Area
              type="stepAfter"
              dataKey="servingInstances"
              name="Serving (with 1h delay)"
              fill="#ccfbf1"
              stroke="#0d9488"
              strokeWidth={2}
            />
            <Bar
              dataKey="instancesNeeded"
              name="Needed Instances"
              fill="#2563eb"
              fillOpacity={0.65}
              radius={[4, 4, 0, 0]}
              barSize={14}
            />
            <Line
              type="monotone"
              dataKey="fixedPeakInstances"
              name="Fixed Peak Provisioned"
              stroke="#94a3b8"
              strokeWidth={2}
              strokeDasharray="6 4"
              dot={false}
            />
            {breachPoints.map((p) => (
              <ReferenceDot
                key={p.hour}
                x={p.label}
                y={p.instancesNeeded}
                r={5}
                fill="#e11d48"
                stroke="#ffffff"
                strokeWidth={2}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {sim.slaBreachCount > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-rose-700">
          <span className="font-semibold">SLA Breach Hours (red dots):</span>
          {breachPoints.map((b) => (
            <span
              key={b.hour}
              className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 font-mono"
            >
              {b.label} (-{b.shortfallInstances})
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function BreakEvenChart({ estimate }: Props) {
  const { breakEven } = estimate;
  const chartData = breakEven.points.filter((p) => p.month % 2 === 0 || p.month === breakEven.breakEvenMonth);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div>
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-violet-600" />
            <h3 className="text-base font-semibold text-slate-900">
              On-Premise vs Cloud Break-Even (Bonus)
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">{breakEven.breakEvenSummary}</p>
        </div>
        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-violet-50 text-violet-700 border border-violet-200">
          {breakEven.breakEvenMonth
            ? `Break-even: Month ${breakEven.breakEvenMonth}`
            : "Cloud Always Cheaper"}
        </span>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 10, right: 12, left: 6, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#475569" }} />
            <YAxis
              tickFormatter={(v) => formatCompactInr(Number(v))}
              tick={{ fontSize: 11, fill: "#475569" }}
              width={72}
            />
            <Tooltip
              formatter={(value, name) => [formatInr(Number(value)), String(name)]}
              contentStyle={{
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
                fontSize: "12px",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <Line
              type="monotone"
              dataKey="onPremiseCumulativeInr"
              name={`On-Premise (${breakEven.onPremiseServers} srv)`}
              stroke="#dc2626"
              strokeWidth={2.5}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="bestCloudCumulativeInr"
              name={`Best Cloud (${breakEven.bestCloudOptionLabel.replace(" (Bonus)", "")})`}
              stroke="#2563eb"
              strokeWidth={2.5}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="paasCumulativeInr"
              name="PaaS"
              stroke="#0d9488"
              strokeWidth={1.75}
              strokeDasharray="5 4"
              dot={false}
            />
            {breakEven.breakEvenMonth !== null && breakEven.breakEvenMonth <= 48 && (
              <ReferenceLine
                x={`M${breakEven.breakEvenMonth}`}
                stroke="#7c3aed"
                strokeDasharray="4 4"
                label={{
                  value: `M${breakEven.breakEvenMonth}`,
                  position: "top",
                  fill: "#7c3aed",
                  fontSize: 11,
                }}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function MixedPlanOptimizerChart({ estimate }: Props) {
  const { mixedPlan } = estimate;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div>
          <div className="flex items-center gap-1.5">
            <TrendingDown className="h-4 w-4 text-emerald-600" />
            <h3 className="text-base font-semibold text-slate-900">
              Mixed Plan Optimizer: Reserved Base + On-Demand Burst (Bonus)
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Optimal split:{" "}
            <span className="font-semibold text-slate-800">
              {mixedPlan.optimalReservedInstances} reserved
            </span>{" "}
            base ({formatInr(mixedPlan.reservedMonthlyInr)}/mo) + on-demand burst (
            {formatInr(mixedPlan.onDemandBurstMonthlyInr)}/mo).
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          Saves {formatInr(mixedPlan.savingsVsOnDemandInr)}/mo vs On-Demand
        </span>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={mixedPlan.candidates}
            margin={{ top: 10, right: 12, left: 6, bottom: 5 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis
              dataKey="reservedInstances"
              tickFormatter={(v) => `${v} res`}
              tick={{ fontSize: 11, fill: "#475569" }}
            />
            <YAxis
              tickFormatter={(v) => formatCompactInr(Number(v))}
              tick={{ fontSize: 11, fill: "#475569" }}
              width={68}
            />
            <Tooltip
              labelFormatter={(v) => `${v} Reserved Base Instances`}
              formatter={(value, name) => [formatInr(Number(value)), String(name)]}
              contentStyle={{
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
                fontSize: "12px",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <Bar
              dataKey="reservedMonthlyInr"
              name="Reserved Base Compute"
              stackId="m"
              fill="#7c3aed"
            />
            <Bar
              dataKey="onDemandBurstMonthlyInr"
              name="On-Demand Peak Burst"
              stackId="m"
              fill="#38bdf8"
              radius={[5, 5, 0, 0]}
            />
            <ReferenceLine
              x={mixedPlan.optimalReservedInstances}
              stroke="#059669"
              strokeWidth={2}
              label={{
                value: "Best",
                position: "top",
                fill: "#059669",
                fontSize: 11,
                fontWeight: 700,
              }}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
