import { BookOpen, Cpu, IndianRupee, ShieldCheck, Layers } from "lucide-react";
import { ABES_RATE_CARD, SYSTEM_PARAMETERS } from "@/config/system";
import { RECOMMENDATION_RULES } from "@/lib/engine";
import { formatInr } from "@/lib/format";

export default function HowWeDecidePage() {
  const deploymentRules = RECOMMENDATION_RULES.filter((r) => r.category === "deployment");
  const serviceRules = RECOMMENDATION_RULES.filter((r) => r.category === "service");

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
          <BookOpen className="h-7 w-7 text-blue-600" />
          How We Decide — Rules, Rate Card & Parameters
        </h1>
        <p className="text-sm text-slate-600 mt-1.5">
          Every recommendation and cost figure produced by CloudWise is 100% deterministic
          and reads directly from{" "}
          <code className="px-1.5 py-0.5 rounded bg-slate-200/70 font-mono text-xs">
            src/config/system.ts
          </code>{" "}
          and{" "}
          <code className="px-1.5 py-0.5 rounded bg-slate-200/70 font-mono text-xs">
            src/lib/engine.ts
          </code>
          .
        </p>
      </div>

      {/* System Parameters */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
          <Cpu className="h-5 w-5 text-blue-600" />
          System Parameters (Single Config File)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="text-xs text-slate-500 font-medium">Target Utilisation</div>
            <div className="text-2xl font-bold text-slate-900 mt-1 font-mono">
              {Math.round(SYSTEM_PARAMETERS.targetUtilisation * 100)}%
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Per running instance</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="text-xs text-slate-500 font-medium">Minimum Instances</div>
            <div className="text-2xl font-bold text-slate-900 mt-1 font-mono">
              {SYSTEM_PARAMETERS.minInstances}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">At every single hour</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="text-xs text-slate-500 font-medium">Scale-Up Delay</div>
            <div className="text-2xl font-bold text-slate-900 mt-1 font-mono">
              {SYSTEM_PARAMETERS.scaleUpDelayHours} hour
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              New instances serve traffic from the next hour
            </div>
          </div>
        </div>
        <div className="rounded-xl bg-blue-50 border border-blue-200 p-4 text-xs text-blue-900 font-mono">
          instances_needed(h) = max({SYSTEM_PARAMETERS.minInstances}, ceil(req_per_s(h) ÷ (instance_capacity ×{" "}
          {SYSTEM_PARAMETERS.targetUtilisation})))
        </div>
      </section>

      {/* Deployment Model Rules */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
        <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-emerald-600" />
          Deployment Model Rules (Evaluated Top-to-Bottom)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-left">
                <th className="py-2 pr-3 font-semibold">Rule ID</th>
                <th className="py-2 px-2 font-semibold">Condition</th>
                <th className="py-2 px-2 font-semibold">Outcome</th>
                <th className="py-2 pl-2 font-semibold">Why</th>
              </tr>
            </thead>
            <tbody>
              {deploymentRules.map((rule) => (
                <tr key={rule.id} className="border-b border-slate-100 last:border-0">
                  <td className="py-3 pr-3 font-mono font-bold text-slate-700 whitespace-nowrap">
                    {rule.id}
                  </td>
                  <td className="py-3 px-2 font-medium text-slate-800">
                    {rule.conditionLabel}
                  </td>
                  <td className="py-3 px-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                      {rule.outcome}
                    </span>
                  </td>
                  <td className="py-3 pl-2 text-slate-600">{rule.rationale}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Service Model Rules */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
        <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
          <Layers className="h-5 w-5 text-blue-600" />
          Service Model Rules (Evaluated Top-to-Bottom)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-left">
                <th className="py-2 pr-3 font-semibold">Rule ID</th>
                <th className="py-2 px-2 font-semibold">Condition</th>
                <th className="py-2 px-2 font-semibold">Outcome</th>
                <th className="py-2 pl-2 font-semibold">Why</th>
              </tr>
            </thead>
            <tbody>
              {serviceRules.map((rule) => (
                <tr key={rule.id} className="border-b border-slate-100 last:border-0">
                  <td className="py-3 pr-3 font-mono font-bold text-slate-700 whitespace-nowrap">
                    {rule.id}
                  </td>
                  <td className="py-3 px-2 font-medium text-slate-800">
                    {rule.conditionLabel}
                  </td>
                  <td className="py-3 px-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold border border-blue-200">
                      {rule.outcome}
                    </span>
                  </td>
                  <td className="py-3 pl-2 text-slate-600">{rule.rationale}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ABES Cloud Rate Card */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
        <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
          <IndianRupee className="h-5 w-5 text-amber-600" />
          ABES Cloud Rate Card (Fictional)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-left">
                <th className="py-2 pr-3 font-semibold">Option</th>
                <th className="py-2 px-2 font-semibold">Price</th>
                <th className="py-2 pl-2 font-semibold">Capacity</th>
              </tr>
            </thead>
            <tbody>
              {Object.values(ABES_RATE_CARD.iaasVms).map((vm) => (
                <tr key={vm.key} className="border-b border-slate-100">
                  <td className="py-2.5 pr-3 font-medium text-slate-800">{vm.label}</td>
                  <td className="py-2.5 px-2 font-mono">{formatInr(vm.hourlyRateInr)} / hr</td>
                  <td className="py-2.5 pl-2 font-mono">{vm.capacityRps} req/s</td>
                </tr>
              ))}
              <tr className="border-b border-slate-100">
                <td className="py-2.5 pr-3 font-medium text-slate-800">
                  Reserved IaaS (any size)
                </td>
                <td className="py-2.5 px-2">40% off, charged all 720 hours / month</td>
                <td className="py-2.5 pl-2">Same as on-demand</td>
              </tr>
              <tr className="border-b border-slate-100">
                <td className="py-2.5 pr-3 font-medium text-slate-800">
                  {ABES_RATE_CARD.paas.label}
                </td>
                <td className="py-2.5 px-2 font-mono">
                  {formatInr(ABES_RATE_CARD.paas.hourlyRateInr)} / hr
                </td>
                <td className="py-2.5 pl-2 font-mono">
                  {ABES_RATE_CARD.paas.capacityRps} req/s
                </td>
              </tr>
              <tr className="border-b border-slate-100">
                <td className="py-2.5 pr-3 font-medium text-slate-800">
                  {ABES_RATE_CARD.saas.label}
                </td>
                <td className="py-2.5 px-2 font-mono">
                  {formatInr(ABES_RATE_CARD.saas.monthlyPerUserInr)} / user / mo
                </td>
                <td className="py-2.5 pl-2">Unlimited</td>
              </tr>
              <tr className="border-b border-slate-100">
                <td className="py-2.5 pr-3 font-medium text-slate-800">
                  {ABES_RATE_CARD.onPremise.label}
                </td>
                <td className="py-2.5 px-2">
                  ₹2,40,000 over 36 mo + ₹3,000 / mo power & upkeep
                </td>
                <td className="py-2.5 pl-2 font-mono">
                  {ABES_RATE_CARD.onPremise.capacityRps} req/s
                </td>
              </tr>
              <tr className="border-b border-slate-100">
                <td className="py-2.5 pr-3 font-medium text-slate-800">
                  {ABES_RATE_CARD.storage.label}
                </td>
                <td className="py-2.5 px-2 font-mono">
                  {formatInr(ABES_RATE_CARD.storage.perGbMonthInr)} / GB-month
                </td>
                <td className="py-2.5 pl-2">—</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-medium text-slate-800">
                  {ABES_RATE_CARD.dataTransferOut.label}
                </td>
                <td className="py-2.5 px-2 font-mono">
                  {formatInr(ABES_RATE_CARD.dataTransferOut.perGbInr)} / GB
                </td>
                <td className="py-2.5 pl-2">—</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
