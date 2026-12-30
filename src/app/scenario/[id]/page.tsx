import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, User } from "lucide-react";
import { EstimateReport } from "@/components/EstimateReport";
import { ScenarioShareActions } from "@/components/ScenarioShareActions";
import { getScenarioById, isDatabaseConfigured } from "@/lib/db";
import { formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ScenarioDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!isDatabaseConfigured()) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-8 space-y-2 text-sm text-amber-900">
        <h1 className="font-bold text-lg">Database not configured</h1>
        <p className="text-xs">
          Set <code className="font-mono">DATABASE_URL</code> in environment variables to
          view shareable scenarios at <code className="font-mono">/scenario/{id}</code>.
        </p>
        <Link href="/" className="inline-block text-xs font-semibold text-blue-700 underline">
          Return to Advisor
        </Link>
      </div>
    );
  }

  const scenario = await getScenarioById(id);
  if (!scenario) notFound();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/scenarios"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Saved Scenarios
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">{scenario.title}</h1>
          {scenario.description && (
            <p className="text-sm text-slate-600">{scenario.description}</p>
          )}
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 pt-1">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {formatDateTime(scenario.createdAt)}
            </span>
            <span className="inline-flex items-center gap-1">
              <User className="h-3.5 w-3.5" />
              {scenario.createdBy}
            </span>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-200/70 text-slate-700">
              /scenario/{scenario.id}
            </span>
          </div>
        </div>
      </div>

      <EstimateReport
        title={scenario.title}
        workload={scenario.workload}
        estimate={scenario.estimate}
        extraActions={<ScenarioShareActions scenarioId={scenario.id} />}
      />
    </div>
  );
}
