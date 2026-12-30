import assert from "node:assert/strict";
import { SYSTEM_PARAMETERS } from "../src/config/system";
import {
  calculateInstancesNeeded,
  runCloudWiseEstimate,
  simulateElasticity,
} from "../src/lib/engine";
import { WORKLOAD_TEMPLATES } from "../src/lib/templates";

// 1. Verify mandatory system parameters match PDF Page 1
assert.equal(SYSTEM_PARAMETERS.targetUtilisation, 0.7, "Target utilisation must be 70%");
assert.equal(SYSTEM_PARAMETERS.minInstances, 1, "Minimum instances must be 1");
assert.equal(SYSTEM_PARAMETERS.scaleUpDelayHours, 1, "Scale-up delay must be 1 hour");
assert.equal(SYSTEM_PARAMETERS.hoursPerMonth, 720, "Hours per month must be 720");

// 2. Verify ceiling formula: ceil(rps / (capacity * 0.7))
assert.equal(calculateInstancesNeeded(0, 100), 1, "Zero traffic still keeps min 1 instance");
assert.equal(calculateInstancesNeeded(70, 100), 1, "70 req/s on 100 cap @ 70% = 1");
assert.equal(calculateInstancesNeeded(71, 100), 2, "71 req/s on 100 cap @ 70% = 2");
assert.equal(calculateInstancesNeeded(280, 400), 1, "280 req/s on 400 cap @ 70% = 1");
assert.equal(calculateInstancesNeeded(281, 400), 2, "281 req/s on 400 cap @ 70% = 2");
assert.equal(calculateInstancesNeeded(105, 150), 1, "105 req/s on PaaS 150 cap @ 70% = 1");
assert.equal(calculateInstancesNeeded(106, 150), 2, "106 req/s on PaaS 150 cap @ 70% = 2");

// 3. Verify 1-hour scale-up delay SLA breach detection
const spikeCurve = [
  50, 50, 50, 50, 50, 50, 50, 50,
  200, 200, 50, 50, 50, 50, 50, 50,
  50, 50, 50, 50, 50, 50, 50, 50,
];
const sim = simulateElasticity(spikeCurve, "small", "Small", 100, 4);
assert.equal(sim.hourly[8].instancesNeeded, 3);
assert.equal(sim.hourly[8].servingInstances, 1);
assert.equal(sim.hourly[8].slaBreach, true, "Hour 08 must breach due to 1-hr delay");
assert.equal(sim.hourly[9].servingInstances, 3, "Hour 09 should have scaled up");
assert.equal(sim.hourly[9].slaBreach, false, "Hour 09 must NOT breach");
assert.equal(sim.hourly[10].servingInstances, 1, "Hour 10 scales down immediately");

// 4. Verify all templates produce valid estimates, recommendations, and mixed plans
for (const tpl of WORKLOAD_TEMPLATES) {
  const est = runCloudWiseEstimate(tpl.workload);
  assert.equal(est.costComparison.length, 6, `${tpl.id} must have 6 cost rows`);
  assert.ok(est.mixedPlan.totalMonthlyInr <= est.costComparison.find((c) => c.id === "iaas_on_demand")!.totalMonthlyInr + 0.01, "Mixed plan must be <= pure on-demand");
  assert.ok(est.mixedPlan.totalMonthlyInr <= est.costComparison.find((c) => c.id === "iaas_reserved")!.totalMonthlyInr + 0.01, "Mixed plan must be <= pure reserved");
  assert.equal(est.breakEven.points.length, 49, "Break-even must cover months 0..48");
}

// 5. Verify campus residency rule & OS control rule
const erp = runCloudWiseEstimate(WORKLOAD_TEMPLATES[0].workload);
assert.equal(erp.recommendation.deploymentModel, "Hybrid", "High-traffic campus ERP -> Hybrid");
const exam = runCloudWiseEstimate(WORKLOAD_TEMPLATES[3].workload);
assert.equal(exam.recommendation.serviceModel, "IaaS", "OS control -> IaaS");
const startup = runCloudWiseEstimate(WORKLOAD_TEMPLATES[2].workload);
assert.equal(startup.recommendation.serviceModel, "SaaS", "18-user startup -> SaaS cheapest");
const research = runCloudWiseEstimate(WORKLOAD_TEMPLATES[4].workload);
assert.equal(research.recommendation.deploymentModel, "Community", "Consortium -> Community");

console.log("ALL CLOUDWISE ENGINE CHECKS PASSED!");
console.log(
  WORKLOAD_TEMPLATES.map((t) => {
    const e = runCloudWiseEstimate(t.workload);
    return {
      template: t.label,
      rec: `${e.recommendation.serviceModel} / ${e.recommendation.deploymentModel}`,
      wastePct: `${e.elasticityIaas.overProvisioningWastePercent}%`,
      slaBreaches: e.elasticityIaas.slaBreachCount,
      mixedReserved: e.mixedPlan.optimalReservedInstances,
      breakEvenMonth: e.breakEven.breakEvenMonth ?? "Never",
    };
  }),
);
