import type { WorkloadInput } from "./types";

export interface WorkloadTemplate {
  id: string;
  label: string;
  badge: string;
  description: string;
  workload: WorkloadInput;
}

export const WORKLOAD_TEMPLATES: WorkloadTemplate[] = [
  {
    id: "college-erp",
    label: "College ERP",
    badge: "Campus",
    description: "Daytime attendance & LMS load with evening dips and on-campus student records.",
    workload: {
      name: "ABES College ERP Portal",
      users: 1200,
      trafficCurve: [
        15, 10, 8, 8, 12, 22, 48, 95, 220, 310, 340, 290,
        240, 275, 320, 280, 210, 140, 110, 95, 80, 60, 38, 22,
      ],
      storageGb: 1500,
      dataOutGb: 850,
      needsOsControl: false,
      dataMustStayOnCampus: true,
      isCommunityWorkload: false,
      vmSize: "auto",
    },
  },
  {
    id: "food-delivery",
    label: "Food Delivery",
    badge: "Spiky",
    description: "Sharp lunch (12–14h) and dinner (19–22h) spikes — ideal for elastic scaling.",
    workload: {
      name: "CampusBites Food Delivery",
      users: 350,
      trafficCurve: [
        30, 18, 12, 10, 12, 20, 35, 65, 90, 110, 165, 280,
        460, 420, 210, 130, 120, 175, 340, 520, 490, 310, 150, 70,
      ],
      storageGb: 600,
      dataOutGb: 1400,
      needsOsControl: false,
      dataMustStayOnCampus: false,
      isCommunityWorkload: false,
      vmSize: "auto",
    },
  },
  {
    id: "incubation-saas",
    label: "Startup SaaS",
    badge: "Lean",
    description: "Small B2B team from the ABES incubation cell with steady business-hour usage.",
    workload: {
      name: "Incubation Cell CRM Startup",
      users: 18,
      trafficCurve: [
        10, 10, 8, 8, 10, 15, 25, 45, 75, 110, 130, 125,
        95, 120, 135, 128, 115, 85, 55, 35, 25, 20, 15, 12,
      ],
      storageGb: 200,
      dataOutGb: 180,
      needsOsControl: false,
      dataMustStayOnCampus: false,
      isCommunityWorkload: false,
      vmSize: "auto",
    },
  },
  {
    id: "exam-portal",
    label: "Exam Portal Surge",
    badge: "Extreme",
    description: "Massive 10 AM and 2 PM result-day surges needing custom OS tuning & caching.",
    workload: {
      name: "Semester Exam & Results Portal",
      users: 4500,
      trafficCurve: [
        20, 15, 12, 12, 18, 35, 70, 140, 310, 680, 920, 540,
        290, 620, 880, 480, 260, 160, 120, 105, 85, 65, 40, 25,
      ],
      storageGb: 2200,
      dataOutGb: 3200,
      needsOsControl: true,
      dataMustStayOnCampus: true,
      isCommunityWorkload: false,
      vmSize: "auto",
    },
  },
  {
    id: "research-hub",
    label: "AKTU Research Hub",
    badge: "Community",
    description: "Shared academic dataset repository across partner engineering colleges.",
    workload: {
      name: "AKTU Shared Research Repository",
      users: 280,
      trafficCurve: [
        40, 35, 32, 30, 35, 45, 65, 90, 140, 180, 210, 200,
        185, 195, 215, 205, 170, 130, 115, 100, 85, 70, 55, 45,
      ],
      storageGb: 4000,
      dataOutGb: 900,
      needsOsControl: true,
      dataMustStayOnCampus: false,
      isCommunityWorkload: true,
      vmSize: "auto",
    },
  },
];

export const DEFAULT_WORKLOAD: WorkloadInput = WORKLOAD_TEMPLATES[1].workload;
