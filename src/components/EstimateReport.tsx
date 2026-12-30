"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Download,
  Layers,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { formatInr, formatPercent } from "@/lib/format";
import { exportScenarioPdf } from "@/lib/pdf";
import type { EstimateResult, WorkloadInput } from "@/lib/types";
import {
  BreakEvenChart,
  CostComparisonChart,
  ElasticitySimulatorChart,
  MixedPlanOptimizerChart,
} from "./EstimateCharts";

interface EstimateReportProps {
  title: string;
  workload: WorkloadInput;
  estimate: EstimateResult;
  shareUrl?: string;
  extraActions?: React.ReactNode;
}

export function EstimateReport({
  title,
  workload,
  estimate,
  shareUrl,
  extraActions,
}: EstimateReportProps) {
  const { recommendation, elasticityIaas, mixedPlan, breakEven } = estimate;

  return (
    <div className="space-y-5">
      {/* Recommendation Hero */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 text-white p-6 shadow-md">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-blue-100 text-xs font-medium">
              <Sparkles className="h-3.5 w-3.5" />
              CloudWise Recommendation Engine
            </div>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <span className="px-3.5 py-1.5 rounded-xl bg-blue-500 text-white font-bold text-lg shadow-sm">
                {recommendation.serviceModel}
              </span>
              <span className="text-slate-300 font-light text-lg">+</span>
              <span className="px-3.5 py-1.5 rounded-xl bg-emerald-500 text-white font-bold text-lg shadow-sm">
                {recommendation.deploymentModel} Cloud
              </span>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed pt-1">
              {recommendation.summary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {extraActions}
            <button
              type="button"
              onClick={() => exportScenarioPdf(title, workload, estimate, shareUrl)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-slate-900 text-xs font-semibold hover:bg-blue-50 transition cursor-pointer shadow-sm"
            >
              <Download className="h-4 w-4" />
              Export PDF
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-5 pt-4 border-t border-white/15">
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-200 flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5" />
              Service Model Reasoning
            </div>
            {recommendation.serviceReasons.map((reason, idx) => (
              <div key={idx} className="text-xs text-slate-200 flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-blue-300 shrink-0 mt-0.5" />
                <span>{reason}</span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-200 flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              Deployment Model Reasoning
            </div>
            {recommendation.deploymentReasons.map((reason, idx) => (
              <div key={idx} className="text-xs text-slate-200 flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300 shrink-0 mt-0.5" />
                <span>{reason}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
          <div className="flex flex-wrap items-center gap-1.5">
            <span>Matched rules:</span>
            {recommendation.matchedRuleIds.map((id) => (
              <span
                key={id}
                className="px-2 py-0.5 rounded bg-white/10 font-mono text-white"
              >
                {id}
              </span>
            ))}
          </div>
          <Link
            href="/how-we-decide"
            className="inline-flex items-center gap-1 text-blue-200 hover:text-white font-medium"
          >
            Inspect all decision rules
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-[11px] font-medium text-slate-500">Lowest Cloud Cost</div>
          <div className="text-xl font-bold text-slate-900 mt-0.5 font-mono">
            {formatInr(recommendation.cheapestCloudOption.totalMonthlyInr)}
          </div>
          <div className="text-[11px] text-emerald-600 font-medium mt-0.5 truncate">
            {recommendation.cheapestCloudOption.label}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-[11px] font-medium text-slate-500">Over-Provisioning Waste</div>
          <div className="text-xl font-bold text-amber-700 mt-0.5 font-mono">
            {formatPercent(elasticityIaas.overProvisioningWastePercent)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Saves {formatInr(elasticityIaas.monthlySavedByScalingInr)}/mo
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
            {elasticityIaas.slaBreachCount > 0 && (
              <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
            )}
            SLA Breach Hours
          </div>
          <div
            className={`text-xl font-bold mt-0.5 font-mono ${
              elasticityIaas.slaBreachCount > 0 ? "text-rose-600" : "text-emerald-600"
            }`}
          >
            {elasticityIaas.slaBreachCount} / 24
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            From {elasticityIaas.scaleUpDelayHours}h scale-up delay
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-[11px] font-medium text-slate-500">
            Mixed Plan / Break-Even
          </div>
          <div className="text-xl font-bold text-violet-700 mt-0.5 font-mono">
            {mixedPlan.optimalReservedInstances} res. ·{" "}
            {breakEven.breakEvenMonth ? `M${breakEven.breakEvenMonth}` : "Cloud"}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {formatInr(mixedPlan.totalMonthlyInr)}/mo optimal mixed
          </div>
        </div>
      </div>

      {/* Charts */}
      <CostComparisonChart estimate={estimate} />
      <ElasticitySimulatorChart estimate={estimate} />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <MixedPlanOptimizerChart estimate={estimate} />
        <BreakEvenChart estimate={estimate} />
      </div>
    </div>
  );
}
