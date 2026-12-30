/**
 * CloudWise — Single Source of Truth for System Parameters & ABES Cloud Rate Card
 * Fundamental Cloud Computing (25VA302) · Problem 2 · CloudWise
 *
 * Every calculation across the recommendation engine, cost comparison,
 * elasticity simulator, mixed-plan optimizer, API, and UI reads from this file.
 */

export const PROJECT_META = {
  name: "CloudWise",
  subtitle: "ABES Cloud Service-Model & Cost Advisor",
  problemNumber: 2,
  defaultRollNo: "2500320100455",
  studentName: "Dhruv Gupta",
  section: "CSE 1",
  course: "Fundamental Cloud Computing (25VA302)",
  institution: "ABES Engineering College, Ghaziabad",
} as const;

/**
 * Mandatory System Parameters (Page 1 of Problem Statement)
 * Keep these in one config file so they are easy to find and change during viva.
 */
export const SYSTEM_PARAMETERS = {
  /** Target utilisation per instance (70% = 0.7) */
  targetUtilisation: 0.7,
  /** Minimum running instances at every hour */
  minInstances: 1,
  /** Scale-up delay in hours: a new instance serves traffic only from the next hour */
  scaleUpDelayHours: 1,
  /** Billing period conventions */
  daysPerMonth: 30,
  hoursPerDay: 24,
  hoursPerMonth: 720, // 30 * 24
  /** On-premise server CapEx amortization window */
  onPremAmortizationMonths: 36,
  /** Reserved IaaS discount fraction (40% off = 0.4) */
  reservedDiscount: 0.4,
  /** Currency formatting */
  currencyCode: "INR",
  currencySymbol: "₹",
} as const;

export type VmSizeKey = "small" | "medium" | "large";

export interface VmSpec {
  key: VmSizeKey;
  label: string;
  vcpu: number;
  ramGb: number;
  hourlyRateInr: number;
  capacityRps: number;
}

/**
 * Fictional ABES Cloud Rate Card (Page 1 of Problem Statement)
 */
export const ABES_RATE_CARD = {
  iaasVms: {
    small: {
      key: "small",
      label: "IaaS VM Small (2 vCPU, 4 GB)",
      vcpu: 2,
      ramGb: 4,
      hourlyRateInr: 4,
      capacityRps: 100,
    },
    medium: {
      key: "medium",
      label: "IaaS VM Medium (4 vCPU, 8 GB)",
      vcpu: 4,
      ramGb: 8,
      hourlyRateInr: 8,
      capacityRps: 200,
    },
    large: {
      key: "large",
      label: "IaaS VM Large (8 vCPU, 16 GB)",
      vcpu: 8,
      ramGb: 16,
      hourlyRateInr: 16,
      capacityRps: 400,
    },
  } satisfies Record<VmSizeKey, VmSpec>,

  paas: {
    label: "PaaS App Instance",
    hourlyRateInr: 6,
    capacityRps: 150,
  },

  saas: {
    label: "SaaS Subscription",
    monthlyPerUserInr: 150,
  },

  onPremise: {
    label: "On-Premise Server (= VM Large)",
    oneTimeCostInr: 240_000,
    amortizationMonths: SYSTEM_PARAMETERS.onPremAmortizationMonths,
    monthlyPowerAndUpkeepInr: 3_000,
    capacityRps: 400,
  },

  storage: {
    label: "Cloud Storage",
    perGbMonthInr: 2,
  },

  dataTransferOut: {
    label: "Data Transfer Out (Egress)",
    perGbInr: 5,
  },
} as const;

export const VM_SIZE_ORDER: VmSizeKey[] = ["small", "medium", "large"];
