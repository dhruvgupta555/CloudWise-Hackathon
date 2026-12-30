import {
  ABES_RATE_CARD,
  SYSTEM_PARAMETERS,
  VM_SIZE_ORDER,
  type VmSizeKey,
} from "@/config/system";
import { formatHourLabel, formatInr } from "./format";
import type {
  BreakEvenAnalysis,
  BreakEvenPoint,
  CostOptionBreakdown,
  ElasticitySimulation,
  EstimateResult,
  HourlySimulationPoint,
  MixedPlanResult,
  RecommendationResult,
  RecommendationRule,
  WorkloadInput,
} from "./types";

/**
 * Transparent recommendation rules — rendered verbatim on /how-we-decide
 * and executed inside recommendArchitecture().
 */
export const RECOMMENDATION_RULES: RecommendationRule[] = [
  {
    id: "DEP-01",
    category: "deployment",
    priority: 1,
    conditionLabel: "Data must stay on campus AND (Peak traffic > 50 req/s OR Data-out > 200 GB/month)",
    outcome: "Hybrid",
    rationale:
      "Sensitive campus data stays on private on-premise servers while public/burst traffic scales elastically on public cloud.",
  },
  {
    id: "DEP-02",
    category: "deployment",
    priority: 2,
    conditionLabel: "Data must stay on campus (with low external traffic: ≤ 50 req/s and ≤ 200 GB/month)",
    outcome: "Private",
    rationale:
      "Regulatory or institutional residency mandates keeping compute and storage inside the campus private cloud.",
  },
  {
    id: "DEP-03",
    category: "deployment",
    priority: 3,
    conditionLabel: "Shared multi-institution / academic consortium workload (no campus-only lock)",
    outcome: "Community",
    rationale:
      "Partner colleges or departments with shared compliance goals pool infrastructure costs in a community cloud.",
  },
  {
    id: "DEP-04",
    category: "deployment",
    priority: 4,
    conditionLabel: "Default (no campus residency lock and not a shared consortium)",
    outcome: "Public",
    rationale:
      "Public cloud offers zero upfront CapEx, pay-as-you-go pricing, instant elasticity, and fastest startup launch.",
  },
  {
    id: "SVC-01",
    category: "service",
    priority: 1,
    conditionLabel: "OS-level control is required (custom kernel, drivers, daemons, or legacy runtime)",
    outcome: "IaaS",
    rationale:
      "Only IaaS gives full virtual machine and operating-system control. PaaS and SaaS abstract away the OS layer.",
  },
  {
    id: "SVC-02",
    category: "service",
    priority: 2,
    conditionLabel: "No OS control needed AND SaaS is cheaper than both PaaS and IaaS mixed plan (typically small user count)",
    outcome: "SaaS",
    rationale:
      "With zero infrastructure to run and bundled storage/transfer, a per-seat SaaS subscription gives the lowest total cost of ownership.",
  },
  {
    id: "SVC-03",
    category: "service",
    priority: 3,
    conditionLabel: "No OS control needed AND spiky traffic (peak ÷ average ≥ 1.8) OR PaaS ≤ IaaS Mixed cost",
    outcome: "PaaS",
    rationale:
      "PaaS removes VM patching and handles rapid horizontal scaling automatically for startups with small ops teams.",
  },
  {
    id: "SVC-04",
    category: "service",
    priority: 4,
    conditionLabel: "No OS control needed, steady traffic (peak ÷ average < 1.8), and IaaS Mixed/Reserved beats PaaS",
    outcome: "IaaS",
    rationale:
      "Steady baseline traffic unlocks the 40% Reserved IaaS discount, producing lower monthly spend than managed PaaS instances.",
  },
];

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Mandatory formula (Page 1):
 * instancesNeeded = max(minInstances, ceil(rps / (capacity * targetUtilisation)))
 */
export function calculateInstancesNeeded(rps: number, instanceCapacityRps: number): number {
  const effectiveCapacity = instanceCapacityRps * SYSTEM_PARAMETERS.targetUtilisation;
  const raw = Math.ceil(Math.max(0, rps) / effectiveCapacity);
  return Math.max(SYSTEM_PARAMETERS.minInstances, raw);
}

/**
 * Simulates 24-hour elastic scaling with the configured scale-up delay.
 *
 * Delay model (exact):
 * - Hour 0 starts steady at needed[0] (no midnight cold-start artifact).
 * - If hour h needs more instances than currently ready, newly requested instances
 *   only start serving after `scaleUpDelayHours` (1 hour), so hour h experiences
 *   an SLA breach with shortfall = needed[h] - serving[h].
 * - Scale-down is immediate when needed[h] <= readyInstances.
 */
export function simulateElasticity(
  trafficCurve: number[],
  unitKey: VmSizeKey | "paas",
  unitLabel: string,
  unitCapacityRps: number,
  hourlyRateInr: number,
  reservedBaseInstances = 0,
): ElasticitySimulation {
  const effectiveCapacityRps = unitCapacityRps * SYSTEM_PARAMETERS.targetUtilisation;
  const delay = Math.max(0, Math.round(SYSTEM_PARAMETERS.scaleUpDelayHours));

  const neededByHour = trafficCurve.map((rps) =>
    calculateInstancesNeeded(rps, unitCapacityRps),
  );
  const fixedPeakInstances = Math.max(...neededByHour);
  const peakRps = Math.max(...trafficCurve);
  const avgRps = trafficCurve.reduce((a, b) => a + b, 0) / trafficCurve.length;
  const peakToAvgRatio = avgRps > 0 ? peakRps / avgRps : 1;

  // Track when pending scale-up requests become active (readyAt[hour] = count added)
  const servingByHour: number[] = new Array(24).fill(0);
  const pendingArrivals = new Map<number, number>();
  let activeCapacity = neededByHour[0];

  for (let h = 0; h < 24; h++) {
    const arrivals = pendingArrivals.get(h);
    if (arrivals && arrivals > activeCapacity) {
      activeCapacity = arrivals;
    }

    const needed = neededByHour[h];
    if (h === 0) {
      servingByHour[h] = needed;
      activeCapacity = needed;
      continue;
    }

    if (needed > activeCapacity) {
      // Currently only activeCapacity serves traffic; request scales up after `delay` hours
      servingByHour[h] = activeCapacity;
      if (delay === 0) {
        servingByHour[h] = needed;
        activeCapacity = needed;
      } else {
        const targetHour = h + delay;
        const prevTarget = pendingArrivals.get(targetHour) ?? 0;
        if (needed > prevTarget) {
          pendingArrivals.set(targetHour, needed);
        }
      }
    } else {
      // Scale down immediately to avoid paying for idle instances
      servingByHour[h] = needed;
      activeCapacity = needed;
    }
  }

  const slaBreachHours: number[] = [];
  const hourly: HourlySimulationPoint[] = trafficCurve.map((rps, h) => {
    const instancesNeeded = neededByHour[h];
    const servingInstances = servingByHour[h];
    const slaBreach = servingInstances < instancesNeeded;
    if (slaBreach) slaBreachHours.push(h);

    const reservedCovered = Math.min(reservedBaseInstances, instancesNeeded);
    const mixedBurstInstances = Math.max(0, instancesNeeded - reservedBaseInstances);

    return {
      hour: h,
      label: formatHourLabel(h),
      rps: round2(rps),
      instancesNeeded,
      servingInstances,
      fixedPeakInstances,
      capacityServedRps: round2(servingInstances * effectiveCapacityRps),
      slaBreach,
      shortfallInstances: Math.max(0, instancesNeeded - servingInstances),
      onDemandCostHourInr: round2(instancesNeeded * hourlyRateInr),
      fixedPeakCostHourInr: round2(fixedPeakInstances * hourlyRateInr),
      reservedBaseInstances: reservedCovered,
      mixedBurstInstances,
    };
  });

  const totalFixedInstanceHoursPerDay = fixedPeakInstances * SYSTEM_PARAMETERS.hoursPerDay;
  const totalNeededInstanceHoursPerDay = neededByHour.reduce((sum, n) => sum + n, 0);

  const overProvisioningWastePercent =
    totalFixedInstanceHoursPerDay > 0
      ? round2(
          ((totalFixedInstanceHoursPerDay - totalNeededInstanceHoursPerDay) /
            totalFixedInstanceHoursPerDay) *
            100,
        )
      : 0;

  const dailyCostFixedInr = round2(totalFixedInstanceHoursPerDay * hourlyRateInr);
  const dailyCostElasticInr = round2(totalNeededInstanceHoursPerDay * hourlyRateInr);
  const monthlyCostFixedInr = round2(dailyCostFixedInr * SYSTEM_PARAMETERS.daysPerMonth);
  const monthlyCostElasticInr = round2(dailyCostElasticInr * SYSTEM_PARAMETERS.daysPerMonth);
  const monthlySavedByScalingInr = round2(monthlyCostFixedInr - monthlyCostElasticInr);

  return {
    unitLabel,
    unitKey,
    unitCapacityRps,
    effectiveCapacityRps: round2(effectiveCapacityRps),
    hourlyRateInr,
    targetUtilisation: SYSTEM_PARAMETERS.targetUtilisation,
    minInstances: SYSTEM_PARAMETERS.minInstances,
    scaleUpDelayHours: delay,
    peakRps: round2(peakRps),
    avgRps: round2(avgRps),
    peakToAvgRatio: round2(peakToAvgRatio),
    fixedPeakInstances,
    totalFixedInstanceHoursPerDay,
    totalNeededInstanceHoursPerDay,
    overProvisioningWastePercent,
    dailyCostFixedInr,
    dailyCostElasticInr,
    monthlyCostFixedInr,
    monthlyCostElasticInr,
    monthlySavedByScalingInr,
    slaBreachHours,
    slaBreachCount: slaBreachHours.length,
    hourly,
  };
}

/**
 * Bonus Feature 2: Mixed plan optimizer (Reserved base + On-Demand peak bursts)
 * Evaluates every reserved count r = 0..peakInstances and picks the minimum monthly total.
 */
export function optimizeMixedPlan(
  trafficCurve: number[],
  vmSize: VmSizeKey,
  storageMonthlyInr: number,
  transferMonthlyInr: number,
): MixedPlanResult {
  const vm = ABES_RATE_CARD.iaasVms[vmSize];
  const neededByHour = trafficCurve.map((rps) =>
    calculateInstancesNeeded(rps, vm.capacityRps),
  );
  const peakInstances = Math.max(...neededByHour);
  const reservedHourlyRate = vm.hourlyRateInr * (1 - SYSTEM_PARAMETERS.reservedDiscount);

  const candidates = [];
  let best = {
    reservedInstances: 0,
    reservedMonthlyInr: 0,
    onDemandBurstMonthlyInr: Infinity,
    computeMonthlyInr: Infinity,
  };

  for (let r = 0; r <= peakInstances; r++) {
    const reservedMonthlyInr = round2(
      r * reservedHourlyRate * SYSTEM_PARAMETERS.hoursPerMonth,
    );
    const dailyBurstInstanceHours = neededByHour.reduce(
      (sum, needed) => sum + Math.max(0, needed - r),
      0,
    );
    const onDemandBurstMonthlyInr = round2(
      dailyBurstInstanceHours * vm.hourlyRateInr * SYSTEM_PARAMETERS.daysPerMonth,
    );
    const computeMonthlyInr = round2(reservedMonthlyInr + onDemandBurstMonthlyInr);

    const row = {
      reservedInstances: r,
      reservedMonthlyInr,
      onDemandBurstMonthlyInr,
      computeMonthlyInr,
    };
    candidates.push(row);

    if (computeMonthlyInr < best.computeMonthlyInr) {
      best = row;
    }
  }

  const pureOnDemandCompute = candidates[0]?.computeMonthlyInr ?? 0;
  const pureReservedCompute = candidates[candidates.length - 1]?.computeMonthlyInr ?? 0;

  return {
    vmSize,
    vmLabel: vm.label,
    hourlyRateInr: vm.hourlyRateInr,
    optimalReservedInstances: best.reservedInstances,
    peakInstances,
    reservedMonthlyInr: best.reservedMonthlyInr,
    onDemandBurstMonthlyInr: best.onDemandBurstMonthlyInr,
    computeMonthlyInr: best.computeMonthlyInr,
    storageMonthlyInr,
    transferMonthlyInr,
    totalMonthlyInr: round2(best.computeMonthlyInr + storageMonthlyInr + transferMonthlyInr),
    savingsVsOnDemandInr: round2(pureOnDemandCompute - best.computeMonthlyInr),
    savingsVsReservedInr: round2(pureReservedCompute - best.computeMonthlyInr),
    candidates,
  };
}

/**
 * Bonus Feature 1: Break-even analysis comparing cumulative cash outflow
 * for On-Premise vs Cloud options over 48 months.
 */
export function calculateBreakEven(
  costComparison: CostOptionBreakdown[],
  onPremiseServers: number,
): BreakEvenAnalysis {
  const onPremiseUpfrontInr =
    onPremiseServers * ABES_RATE_CARD.onPremise.oneTimeCostInr;
  const onPremiseMonthlyRecurringInr =
    onPremiseServers * ABES_RATE_CARD.onPremise.monthlyPowerAndUpkeepInr;

  const getCost = (id: CostOptionBreakdown["id"]) =>
    costComparison.find((c) => c.id === id)?.totalMonthlyInr ?? 0;

  const iaasOnDemandMonthly = getCost("iaas_on_demand");
  const iaasReservedMonthly = getCost("iaas_reserved");
  const iaasMixedMonthly = getCost("iaas_mixed");
  const paasMonthly = getCost("paas");
  const saasMonthly = getCost("saas");

  const cloudOnly = costComparison.filter((c) => c.id !== "on_premise");
  const bestCloud = cloudOnly.reduce((min, item) =>
    item.totalMonthlyInr < min.totalMonthlyInr ? item : min,
  );

  const points: BreakEvenPoint[] = [];
  let breakEvenMonth: number | null = null;

  for (let m = 0; m <= 48; m++) {
    const onPremCum = round2(onPremiseUpfrontInr + onPremiseMonthlyRecurringInr * m);
    const bestCloudCum = round2(bestCloud.totalMonthlyInr * m);

    if (breakEvenMonth === null && m > 0 && onPremCum <= bestCloudCum) {
      breakEvenMonth = m;
    }

    points.push({
      month: m,
      label: m === 0 ? "M0" : `M${m}`,
      onPremiseCumulativeInr: onPremCum,
      iaasOnDemandCumulativeInr: round2(iaasOnDemandMonthly * m),
      iaasReservedCumulativeInr: round2(iaasReservedMonthly * m),
      iaasMixedCumulativeInr: round2(iaasMixedMonthly * m),
      paasCumulativeInr: round2(paasMonthly * m),
      saasCumulativeInr: round2(saasMonthly * m),
      bestCloudCumulativeInr: bestCloudCum,
    });
  }

  let exactBreakEvenMonth = breakEvenMonth;
  let breakEvenSummary = "";
  const monthlyDiff = bestCloud.totalMonthlyInr - onPremiseMonthlyRecurringInr;

  if (monthlyDiff <= 0) {
    exactBreakEvenMonth = null;
    breakEvenSummary = `${bestCloud.label} (${formatInr(bestCloud.totalMonthlyInr)}/mo) is cheaper than even on-premise power & upkeep (${formatInr(onPremiseMonthlyRecurringInr)}/mo), so on-premise never breaks even.`;
  } else {
    const analytical = Math.ceil(onPremiseUpfrontInr / monthlyDiff);
    exactBreakEvenMonth = analytical;
    if (analytical <= 48) {
      breakEvenSummary = `On-premise becomes cheaper than ${bestCloud.label} in Month ${analytical} (upfront ${formatInr(onPremiseUpfrontInr)} recovered at ${formatInr(monthlyDiff)}/mo savings).`;
    } else {
      breakEvenSummary = `On-premise takes ${analytical} months (${(analytical / 12).toFixed(1)} years) to break even against ${bestCloud.label} — beyond the 36-month hardware lifecycle.`;
    }
  }

  return {
    onPremiseServers,
    onPremiseUpfrontInr,
    onPremiseMonthlyRecurringInr,
    bestCloudOptionId: bestCloud.id,
    bestCloudOptionLabel: bestCloud.label,
    bestCloudMonthlyInr: bestCloud.totalMonthlyInr,
    breakEvenMonth: exactBreakEvenMonth,
    breakEvenSummary,
    points,
  };
}

/**
 * Deterministic recommendation engine mapped 1:1 to RECOMMENDATION_RULES.
 */
function recommendArchitecture(
  workload: WorkloadInput,
  peakRps: number,
  peakToAvgRatio: number,
  costComparison: CostOptionBreakdown[],
  recommendedVmSize: VmSizeKey,
): RecommendationResult {
  const matchedRuleIds: string[] = [];
  const deploymentReasons: string[] = [];
  const serviceReasons: string[] = [];

  // Deployment model selection
  let deploymentModel: RecommendationResult["deploymentModel"] = "Public";
  const hasPublicTraffic = peakRps > 50 || workload.dataOutGb > 200;

  if (workload.dataMustStayOnCampus && hasPublicTraffic) {
    deploymentModel = "Hybrid";
    matchedRuleIds.push("DEP-01");
    deploymentReasons.push(
      `Data residency requires keeping sensitive records on campus, while peak traffic (${Math.round(peakRps)} req/s) and egress (${workload.dataOutGb} GB/mo) benefit from elastic public-cloud burst capacity.`,
    );
  } else if (workload.dataMustStayOnCampus) {
    deploymentModel = "Private";
    matchedRuleIds.push("DEP-02");
    deploymentReasons.push(
      `Data must stay on campus and external traffic is modest (${Math.round(peakRps)} req/s peak, ${workload.dataOutGb} GB/mo egress), fitting a campus private cloud.`,
    );
  } else if (workload.isCommunityWorkload) {
    deploymentModel = "Community";
    matchedRuleIds.push("DEP-03");
    deploymentReasons.push(
      "Marked as a shared academic/consortium workload with no single-campus lock, making a community cloud cost-effective for partner institutions.",
    );
  } else {
    deploymentModel = "Public";
    matchedRuleIds.push("DEP-04");
    deploymentReasons.push(
      "No campus data-residency constraint applies, so a public cloud delivers pay-as-you-go flexibility, zero CapEx, and fastest launch.",
    );
  }

  // Service model selection
  const findCost = (id: CostOptionBreakdown["id"]) =>
    costComparison.find((c) => c.id === id)!;
  const saas = findCost("saas");
  const paas = findCost("paas");
  const iaasMixed = findCost("iaas_mixed");
  const iaasOnDemand = findCost("iaas_on_demand");

  const cloudOnly = costComparison.filter((c) => c.id !== "on_premise");
  const cheapestCloudOption = cloudOnly.reduce((min, item) =>
    item.totalMonthlyInr < min.totalMonthlyInr ? item : min,
  );
  const cheapestOverallOption = costComparison.reduce((min, item) =>
    item.totalMonthlyInr < min.totalMonthlyInr ? item : min,
  );

  let serviceModel: RecommendationResult["serviceModel"] = "PaaS";

  if (workload.needsOsControl) {
    serviceModel = "IaaS";
    matchedRuleIds.push("SVC-01");
    serviceReasons.push(
      "OS-level control was requested (custom kernel, system daemons, or specialized runtime), which only IaaS virtual machines provide.",
    );
    serviceReasons.push(
      `Recommended VM tier: ${ABES_RATE_CARD.iaasVms[recommendedVmSize].label}. Mixed plan (${iaasMixed.reservedInstances} reserved + burst) costs ${formatInr(iaasMixed.totalMonthlyInr)}/mo vs ${formatInr(iaasOnDemand.totalMonthlyInr)}/mo pure on-demand.`,
    );
  } else if (
    saas.totalMonthlyInr <= paas.totalMonthlyInr &&
    saas.totalMonthlyInr <= iaasMixed.totalMonthlyInr
  ) {
    serviceModel = "SaaS";
    matchedRuleIds.push("SVC-02");
    serviceReasons.push(
      `No OS control is needed, and for ${workload.users} users SaaS (${formatInr(saas.totalMonthlyInr)}/mo) is cheaper than both PaaS (${formatInr(paas.totalMonthlyInr)}/mo) and IaaS Mixed (${formatInr(iaasMixed.totalMonthlyInr)}/mo).`,
    );
    serviceReasons.push(
      "SaaS eliminates server patching, scaling ops, and separate storage/egress billing.",
    );
  } else if (peakToAvgRatio >= 1.8 || paas.totalMonthlyInr <= iaasMixed.totalMonthlyInr) {
    serviceModel = "PaaS";
    matchedRuleIds.push("SVC-03");
    serviceReasons.push(
      peakToAvgRatio >= 1.8
        ? `Traffic is spiky (peak-to-average ratio ${peakToAvgRatio.toFixed(2)}×), where managed PaaS auto-scaling simplifies operations with no OS management overhead.`
        : `PaaS (${formatInr(paas.totalMonthlyInr)}/mo) beats or matches IaaS Mixed (${formatInr(iaasMixed.totalMonthlyInr)}/mo) without managing virtual machines.`,
    );
    serviceReasons.push(
      `Note: For pure lowest cost, ${cheapestCloudOption.label} is ${formatInr(cheapestCloudOption.totalMonthlyInr)}/mo.`,
    );
  } else {
    serviceModel = "IaaS";
    matchedRuleIds.push("SVC-04");
    serviceReasons.push(
      `Traffic is relatively steady (peak-to-average ratio ${peakToAvgRatio.toFixed(2)}×), allowing IaaS Mixed/Reserved discounts to beat PaaS (${formatInr(iaasMixed.totalMonthlyInr)}/mo vs ${formatInr(paas.totalMonthlyInr)}/mo).`,
    );
  }

  const summary = `Deploy as ${serviceModel} on a ${deploymentModel} Cloud. Cheapest cloud option: ${cheapestCloudOption.label} (${formatInr(cheapestCloudOption.totalMonthlyInr)}/mo).`;

  return {
    serviceModel,
    deploymentModel,
    serviceReasons,
    deploymentReasons,
    matchedRuleIds,
    cheapestCloudOption,
    cheapestOverallOption,
    recommendedVmSize,
    summary,
  };
}

/**
 * Main entry point — runs the complete CloudWise calculation pipeline.
 */
export function runCloudWiseEstimate(workload: WorkloadInput): EstimateResult {
  const storageMonthlyInr = round2(
    workload.storageGb * ABES_RATE_CARD.storage.perGbMonthInr,
  );
  const transferMonthlyInr = round2(
    workload.dataOutGb * ABES_RATE_CARD.dataTransferOut.perGbInr,
  );

  // Compare all 3 VM sizes to find the lowest-cost VM automatically
  const vmComparisons = VM_SIZE_ORDER.map((vmKey) => {
    const spec = ABES_RATE_CARD.iaasVms[vmKey];
    const sim = simulateElasticity(
      workload.trafficCurve,
      vmKey,
      spec.label,
      spec.capacityRps,
      spec.hourlyRateInr,
    );
    const reservedComputeInr = round2(
      sim.fixedPeakInstances *
        spec.hourlyRateInr *
        (1 - SYSTEM_PARAMETERS.reservedDiscount) *
        SYSTEM_PARAMETERS.hoursPerMonth,
    );
    return {
      vmSize: vmKey,
      label: spec.label,
      onDemandComputeInr: sim.monthlyCostElasticInr,
      reservedComputeInr,
      peakInstances: sim.fixedPeakInstances,
    };
  });

  const selectedVmSize: VmSizeKey =
    workload.vmSize && workload.vmSize !== "auto"
      ? workload.vmSize
      : vmComparisons.reduce((best, cur) =>
          cur.onDemandComputeInr < best.onDemandComputeInr ? cur : best,
        ).vmSize;

  const selectedVm = ABES_RATE_CARD.iaasVms[selectedVmSize];

  // Mixed-plan optimization (Bonus 2)
  const mixedPlan = optimizeMixedPlan(
    workload.trafficCurve,
    selectedVmSize,
    storageMonthlyInr,
    transferMonthlyInr,
  );

  // Elasticity simulations (IaaS + PaaS)
  const elasticityIaas = simulateElasticity(
    workload.trafficCurve,
    selectedVmSize,
    selectedVm.label,
    selectedVm.capacityRps,
    selectedVm.hourlyRateInr,
    mixedPlan.optimalReservedInstances,
  );
  const elasticityPaas = simulateElasticity(
    workload.trafficCurve,
    "paas",
    ABES_RATE_CARD.paas.label,
    ABES_RATE_CARD.paas.capacityRps,
    ABES_RATE_CARD.paas.hourlyRateInr,
  );

  // Reserved IaaS (full 720 hours at 40% off for peak capacity)
  const reservedComputeMonthlyInr = round2(
    elasticityIaas.fixedPeakInstances *
      selectedVm.hourlyRateInr *
      (1 - SYSTEM_PARAMETERS.reservedDiscount) *
      SYSTEM_PARAMETERS.hoursPerMonth,
  );

  // SaaS subscription
  const saasComputeMonthlyInr = round2(
    workload.users * ABES_RATE_CARD.saas.monthlyPerUserInr,
  );

  // On-premise servers (= VM Large, amortized over 36 months + power/upkeep)
  const onPremiseServers = Math.max(
    ...workload.trafficCurve.map((rps) =>
      calculateInstancesNeeded(rps, ABES_RATE_CARD.onPremise.capacityRps),
    ),
  );
  const onPremAmortizedMonthly =
    (onPremiseServers * ABES_RATE_CARD.onPremise.oneTimeCostInr) /
    ABES_RATE_CARD.onPremise.amortizationMonths;
  const onPremPowerMonthly =
    onPremiseServers * ABES_RATE_CARD.onPremise.monthlyPowerAndUpkeepInr;
  const onPremiseMonthlyCompute = round2(onPremAmortizedMonthly + onPremPowerMonthly);

  const costComparison: CostOptionBreakdown[] = [
    {
      id: "iaas_on_demand",
      label: "On-Demand IaaS",
      serviceModel: "IaaS",
      subtitle: `${selectedVm.label} · elastic hourly`,
      computeMonthlyInr: elasticityIaas.monthlyCostElasticInr,
      storageMonthlyInr,
      transferMonthlyInr,
      totalMonthlyInr: round2(
        elasticityIaas.monthlyCostElasticInr + storageMonthlyInr + transferMonthlyInr,
      ),
      vmSizeUsed: selectedVmSize,
      instancesPeak: elasticityIaas.fixedPeakInstances,
      notes: [
        `Uses ${elasticityIaas.totalNeededInstanceHoursPerDay} instance-hrs/day × 30 days × ₹${selectedVm.hourlyRateInr}/hr`,
        `Saves ${formatInr(elasticityIaas.monthlySavedByScalingInr)}/mo vs fixed peak provisioning`,
      ],
    },
    {
      id: "iaas_reserved",
      label: "Reserved IaaS (40% off)",
      serviceModel: "IaaS",
      subtitle: `${elasticityIaas.fixedPeakInstances} × ${selectedVmSize.toUpperCase()} · 720 hrs/mo`,
      computeMonthlyInr: reservedComputeMonthlyInr,
      storageMonthlyInr,
      transferMonthlyInr,
      totalMonthlyInr: round2(
        reservedComputeMonthlyInr + storageMonthlyInr + transferMonthlyInr,
      ),
      vmSizeUsed: selectedVmSize,
      instancesPeak: elasticityIaas.fixedPeakInstances,
      reservedInstances: elasticityIaas.fixedPeakInstances,
      notes: [
        `Charged all 720 hrs/mo at ₹${round2(selectedVm.hourlyRateInr * 0.6)}/hr (40% discount)`,
        "Zero scale-up SLA breaches since peak capacity is always online",
      ],
    },
    {
      id: "iaas_mixed",
      label: "Mixed IaaS (Bonus)",
      serviceModel: "IaaS",
      subtitle: `${mixedPlan.optimalReservedInstances} reserved + burst on-demand`,
      computeMonthlyInr: mixedPlan.computeMonthlyInr,
      storageMonthlyInr,
      transferMonthlyInr,
      totalMonthlyInr: mixedPlan.totalMonthlyInr,
      vmSizeUsed: selectedVmSize,
      instancesPeak: mixedPlan.peakInstances,
      reservedInstances: mixedPlan.optimalReservedInstances,
      notes: [
        `Auto-selected cheapest split: ${mixedPlan.optimalReservedInstances} reserved base + on-demand peak`,
        `Saves ${formatInr(mixedPlan.savingsVsOnDemandInr)}/mo vs pure on-demand`,
      ],
    },
    {
      id: "paas",
      label: "PaaS App Instances",
      serviceModel: "PaaS",
      subtitle: `150 req/s per instance · ₹${ABES_RATE_CARD.paas.hourlyRateInr}/hr`,
      computeMonthlyInr: elasticityPaas.monthlyCostElasticInr,
      storageMonthlyInr,
      transferMonthlyInr,
      totalMonthlyInr: round2(
        elasticityPaas.monthlyCostElasticInr + storageMonthlyInr + transferMonthlyInr,
      ),
      instancesPeak: elasticityPaas.fixedPeakInstances,
      notes: [
        `Managed runtime scales 1 instance at a time (peak ${elasticityPaas.fixedPeakInstances} instances)`,
        "No OS patching or VM lifecycle management",
      ],
    },
    {
      id: "saas",
      label: "SaaS Subscription",
      serviceModel: "SaaS",
      subtitle: `${workload.users} users × ₹${ABES_RATE_CARD.saas.monthlyPerUserInr}/user/mo`,
      computeMonthlyInr: saasComputeMonthlyInr,
      storageMonthlyInr: 0,
      transferMonthlyInr: 0,
      totalMonthlyInr: saasComputeMonthlyInr,
      notes: [
        "Unlimited traffic capacity included in per-seat subscription",
        "Storage and data transfer out bundled in SaaS (₹0 separate add-on)",
      ],
    },
    {
      id: "on_premise",
      label: "On-Premise Servers",
      serviceModel: "On-Premise",
      subtitle: `${onPremiseServers} × server (= VM Large) · 36-mo amort.`,
      computeMonthlyInr: onPremiseMonthlyCompute,
      storageMonthlyInr: 0,
      transferMonthlyInr: 0,
      totalMonthlyInr: onPremiseMonthlyCompute,
      instancesPeak: onPremiseServers,
      notes: [
        `CapEx: ${onPremiseServers} × ₹2,40,000 ÷ 36 mo = ${formatInr(onPremAmortizedMonthly)}/mo`,
        `Power & upkeep: ${onPremiseServers} × ₹3,000 = ${formatInr(onPremPowerMonthly)}/mo (campus LAN/SAN included)`,
      ],
    },
  ];

  // Workload summary
  const peakRps = Math.max(...workload.trafficCurve);
  const peakHourIdx = workload.trafficCurve.indexOf(peakRps);
  const avgRps =
    workload.trafficCurve.reduce((sum, v) => sum + v, 0) / workload.trafficCurve.length;
  const peakToAvgRatio = avgRps > 0 ? round2(peakRps / avgRps) : 1;
  const totalDailyRequestsEstimate = Math.round(
    workload.trafficCurve.reduce((sum, rps) => sum + rps * 3600, 0),
  );

  // Break-even analysis (Bonus 1)
  const breakEven = calculateBreakEven(costComparison, onPremiseServers);

  // Recommendation engine
  const recommendation = recommendArchitecture(
    workload,
    peakRps,
    peakToAvgRatio,
    costComparison,
    selectedVmSize,
  );

  return {
    systemParameters: {
      targetUtilisation: SYSTEM_PARAMETERS.targetUtilisation,
      minInstances: SYSTEM_PARAMETERS.minInstances,
      scaleUpDelayHours: SYSTEM_PARAMETERS.scaleUpDelayHours,
      daysPerMonth: SYSTEM_PARAMETERS.daysPerMonth,
      hoursPerMonth: SYSTEM_PARAMETERS.hoursPerMonth,
      onPremAmortizationMonths: SYSTEM_PARAMETERS.onPremAmortizationMonths,
    },
    workloadSummary: {
      users: workload.users,
      peakRps: round2(peakRps),
      avgRps: round2(avgRps),
      peakHourLabel: formatHourLabel(peakHourIdx),
      totalDailyRequestsEstimate,
      peakToAvgRatio,
      storageGb: workload.storageGb,
      dataOutGb: workload.dataOutGb,
      needsOsControl: workload.needsOsControl,
      dataMustStayOnCampus: workload.dataMustStayOnCampus,
      isCommunityWorkload: Boolean(workload.isCommunityWorkload),
    },
    selectedVmSize,
    vmComparisons,
    costComparison,
    elasticityIaas,
    elasticityPaas,
    mixedPlan,
    breakEven,
    recommendation,
    generatedAt: new Date().toISOString(),
  };
}
