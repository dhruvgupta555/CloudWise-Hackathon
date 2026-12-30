import { z } from "zod";
import type { VmSizeKey } from "@/config/system";

export type ServiceModel = "IaaS" | "PaaS" | "SaaS";
export type DeploymentModel = "Public" | "Private" | "Hybrid" | "Community";

export const workloadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Scenario name is required")
    .max(120, "Scenario name must be 120 characters or fewer"),
  users: z.coerce
    .number()
    .int("Users must be a whole number")
    .min(1, "At least 1 user is required")
    .max(1_000_000, "Users must be 1,000,000 or fewer"),
  trafficCurve: z
    .array(
      z.coerce
        .number()
        .min(0, "Traffic RPS cannot be negative")
        .max(100_000, "Hourly RPS exceeds simulator limit (100,000)"),
    )
    .length(24, "Traffic curve must contain exactly 24 hourly values (00:00–23:00)"),
  storageGb: z.coerce
    .number()
    .min(0, "Storage GB cannot be negative")
    .max(10_000_000, "Storage GB exceeds limit"),
  dataOutGb: z.coerce
    .number()
    .min(0, "Data transfer out GB cannot be negative")
    .max(10_000_000, "Data transfer out GB exceeds limit"),
  needsOsControl: z.boolean().default(false),
  dataMustStayOnCampus: z.boolean().default(false),
  isCommunityWorkload: z.boolean().optional().default(false),
  vmSize: z.enum(["auto", "small", "medium", "large"]).optional().default("auto"),
});

export type WorkloadInput = z.infer<typeof workloadSchema>;

export interface CostOptionBreakdown {
  id: "iaas_on_demand" | "iaas_reserved" | "iaas_mixed" | "paas" | "saas" | "on_premise";
  label: string;
  serviceModel: ServiceModel | "On-Premise";
  subtitle: string;
  computeMonthlyInr: number;
  storageMonthlyInr: number;
  transferMonthlyInr: number;
  totalMonthlyInr: number;
  vmSizeUsed?: VmSizeKey;
  instancesPeak?: number;
  reservedInstances?: number;
  notes: string[];
}

export interface HourlySimulationPoint {
  hour: number;
  label: string;
  rps: number;
  instancesNeeded: number;
  servingInstances: number;
  fixedPeakInstances: number;
  capacityServedRps: number;
  slaBreach: boolean;
  shortfallInstances: number;
  onDemandCostHourInr: number;
  fixedPeakCostHourInr: number;
  reservedBaseInstances: number;
  mixedBurstInstances: number;
}

export interface ElasticitySimulation {
  unitLabel: string;
  unitKey: VmSizeKey | "paas";
  unitCapacityRps: number;
  effectiveCapacityRps: number;
  hourlyRateInr: number;
  targetUtilisation: number;
  minInstances: number;
  scaleUpDelayHours: number;
  peakRps: number;
  avgRps: number;
  peakToAvgRatio: number;
  fixedPeakInstances: number;
  totalFixedInstanceHoursPerDay: number;
  totalNeededInstanceHoursPerDay: number;
  overProvisioningWastePercent: number;
  dailyCostFixedInr: number;
  dailyCostElasticInr: number;
  monthlyCostFixedInr: number;
  monthlyCostElasticInr: number;
  monthlySavedByScalingInr: number;
  slaBreachHours: number[];
  slaBreachCount: number;
  hourly: HourlySimulationPoint[];
}

export interface MixedPlanResult {
  vmSize: VmSizeKey;
  vmLabel: string;
  hourlyRateInr: number;
  optimalReservedInstances: number;
  peakInstances: number;
  reservedMonthlyInr: number;
  onDemandBurstMonthlyInr: number;
  computeMonthlyInr: number;
  storageMonthlyInr: number;
  transferMonthlyInr: number;
  totalMonthlyInr: number;
  savingsVsOnDemandInr: number;
  savingsVsReservedInr: number;
  candidates: {
    reservedInstances: number;
    reservedMonthlyInr: number;
    onDemandBurstMonthlyInr: number;
    computeMonthlyInr: number;
  }[];
}

export interface BreakEvenPoint {
  month: number;
  label: string;
  onPremiseCumulativeInr: number;
  iaasOnDemandCumulativeInr: number;
  iaasReservedCumulativeInr: number;
  iaasMixedCumulativeInr: number;
  paasCumulativeInr: number;
  saasCumulativeInr: number;
  bestCloudCumulativeInr: number;
}

export interface BreakEvenAnalysis {
  onPremiseServers: number;
  onPremiseUpfrontInr: number;
  onPremiseMonthlyRecurringInr: number;
  bestCloudOptionId: CostOptionBreakdown["id"];
  bestCloudOptionLabel: string;
  bestCloudMonthlyInr: number;
  breakEvenMonth: number | null; // null if on-prem never beats cloud
  breakEvenSummary: string;
  points: BreakEvenPoint[];
}

export interface RecommendationRule {
  id: string;
  category: "deployment" | "service";
  priority: number;
  conditionLabel: string;
  outcome: DeploymentModel | ServiceModel;
  rationale: string;
}

export interface RecommendationResult {
  serviceModel: ServiceModel;
  deploymentModel: DeploymentModel;
  serviceReasons: string[];
  deploymentReasons: string[];
  matchedRuleIds: string[];
  cheapestCloudOption: CostOptionBreakdown;
  cheapestOverallOption: CostOptionBreakdown;
  recommendedVmSize: VmSizeKey;
  summary: string;
}

export interface EstimateResult {
  systemParameters: {
    targetUtilisation: number;
    minInstances: number;
    scaleUpDelayHours: number;
    daysPerMonth: number;
    hoursPerMonth: number;
    onPremAmortizationMonths: number;
  };
  workloadSummary: {
    users: number;
    peakRps: number;
    avgRps: number;
    peakHourLabel: string;
    totalDailyRequestsEstimate: number;
    peakToAvgRatio: number;
    storageGb: number;
    dataOutGb: number;
    needsOsControl: boolean;
    dataMustStayOnCampus: boolean;
    isCommunityWorkload: boolean;
  };
  selectedVmSize: VmSizeKey;
  vmComparisons: {
    vmSize: VmSizeKey;
    label: string;
    onDemandComputeInr: number;
    reservedComputeInr: number;
    peakInstances: number;
  }[];
  costComparison: CostOptionBreakdown[];
  elasticityIaas: ElasticitySimulation;
  elasticityPaas: ElasticitySimulation;
  mixedPlan: MixedPlanResult;
  breakEven: BreakEvenAnalysis;
  recommendation: RecommendationResult;
  generatedAt: string;
}

export interface SavedScenario {
  id: string;
  title: string;
  description: string;
  workload: WorkloadInput;
  estimate: EstimateResult;
  createdBy: string;
  createdAt: string;
}
