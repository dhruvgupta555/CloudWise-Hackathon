import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { PROJECT_META } from "@/config/system";
import { formatInr, formatPercent } from "./format";
import type { EstimateResult, WorkloadInput } from "./types";

function pdfCurrency(amount: number): string {
  // jsPDF built-in Helvetica lacks the ₹ glyph, so format with "Rs. " for crisp rendering
  return formatInr(amount).replace("₹", "Rs. ");
}

export function exportScenarioPdf(
  title: string,
  workload: WorkloadInput,
  estimate: EstimateResult,
  shareUrl?: string,
) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 30, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("CloudWise Architecture & Cost Report", 14, 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(
    `${PROJECT_META.course}  |  ${PROJECT_META.studentName} (${PROJECT_META.defaultRollNo})  |  ABES Cloud Rate Card`,
    14,
    22,
  );

  let y = 40;
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(title || workload.name, 14, y);
  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Generated: ${new Date().toLocaleString("en-IN")}  |  Target Utilisation: ${Math.round(estimate.systemParameters.targetUtilisation * 100)}%  |  Min Instances: ${estimate.systemParameters.minInstances}  |  Scale-Up Delay: ${estimate.systemParameters.scaleUpDelayHours} hr`,
    14,
    y,
  );
  if (shareUrl) {
    y += 5;
    doc.text(`Shareable URL: ${shareUrl}`, 14, y);
  }

  // Recommendation box
  y += 8;
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(147, 197, 253);
  doc.roundedRect(14, y, 182, 24, 2, 2, "FD");
  doc.setTextColor(30, 64, 175);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(
    `Recommendation: ${estimate.recommendation.serviceModel}  /  ${estimate.recommendation.deploymentModel} Cloud`,
    19,
    y + 8,
  );
  doc.setTextColor(30, 41, 59);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  const summaryLines = doc.splitTextToSize(
    estimate.recommendation.summary,
    172,
  );
  doc.text(summaryLines, 19, y + 15);
  y += 32;

  // Workload Inputs Table
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("1. Workload Profile", 14, y);
  autoTable(doc, {
    startY: y + 3,
    head: [["Metric", "Value", "Metric", "Value"]],
    body: [
      [
        "Active Users",
        workload.users.toLocaleString("en-IN"),
        "Peak Traffic",
        `${estimate.workloadSummary.peakRps} req/s (${estimate.workloadSummary.peakHourLabel})`,
      ],
      [
        "Average Traffic",
        `${estimate.workloadSummary.avgRps.toFixed(1)} req/s`,
        "Peak / Avg Ratio",
        `${estimate.workloadSummary.peakToAvgRatio.toFixed(2)}x`,
      ],
      [
        "Storage",
        `${workload.storageGb} GB`,
        "Data Transfer Out",
        `${workload.dataOutGb} GB/mo`,
      ],
      [
        "OS-Level Control",
        workload.needsOsControl ? "Yes" : "No",
        "Data on Campus",
        workload.dataMustStayOnCampus ? "Yes" : "No",
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [30, 41, 59], fontSize: 9 },
    bodyStyles: { fontSize: 8.5 },
    margin: { left: 14, right: 14 },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 9;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("2. Monthly Cost Comparison (30-Day Month, ABES Cloud)", 14, y);
  autoTable(doc, {
    startY: y + 3,
    head: [["Option", "Model", "Compute", "Storage", "Transfer", "Total / mo"]],
    body: estimate.costComparison.map((c) => [
      c.label,
      c.serviceModel,
      pdfCurrency(c.computeMonthlyInr),
      pdfCurrency(c.storageMonthlyInr),
      pdfCurrency(c.transferMonthlyInr),
      pdfCurrency(c.totalMonthlyInr),
    ]),
    theme: "striped",
    headStyles: { fillColor: [37, 99, 235], fontSize: 9 },
    bodyStyles: { fontSize: 8.5 },
    margin: { left: 14, right: 14 },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 9;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("3. Elasticity Simulation & Bonus Insights", 14, y);
  autoTable(doc, {
    startY: y + 3,
    head: [["Insight", "Result"]],
    body: [
      [
        "Fixed Peak Provisioning Waste",
        formatPercent(estimate.elasticityIaas.overProvisioningWastePercent),
      ],
      [
        "Monthly Savings from Elastic Scaling (IaaS)",
        pdfCurrency(estimate.elasticityIaas.monthlySavedByScalingInr),
      ],
      [
        "SLA Breach Hours (1-hr Scale-Up Delay)",
        estimate.elasticityIaas.slaBreachCount > 0
          ? estimate.elasticityIaas.slaBreachHours
              .map((h) => `${String(h).padStart(2, "0")}:00`)
              .join(", ")
          : "None (0 hours)",
      ],
      [
        "Optimal Mixed Plan (Bonus)",
        `${estimate.mixedPlan.optimalReservedInstances} reserved + burst (${pdfCurrency(estimate.mixedPlan.totalMonthlyInr)}/mo)`,
      ],
      [
        "On-Premise Break-Even Analysis (Bonus)",
        estimate.breakEven.breakEvenSummary.replace(/₹/g, "Rs. "),
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [15, 118, 110], fontSize: 9 },
    bodyStyles: { fontSize: 8.5 },
    margin: { left: 14, right: 14 },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 9;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("4. Reasoning & Matched Rules", 14, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const reasons = [
    ...estimate.recommendation.deploymentReasons.map((r) => `• [Deployment] ${r}`),
    ...estimate.recommendation.serviceReasons.map((r) => `• [Service] ${r}`),
    `• Matched Rule IDs: ${estimate.recommendation.matchedRuleIds.join(", ")}`,
  ];
  for (const line of reasons) {
    const wrapped = doc.splitTextToSize(line.replace(/₹/g, "Rs. "), 180);
    doc.text(wrapped, 14, y);
    y += wrapped.length * 4.5 + 1;
  }

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    "All prices are simulated using the fictional ABES Cloud rate card. Nothing is actually billed.",
    14,
    288,
  );

  const safeSlug = (title || workload.name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  doc.save(`cloudwise-${safeSlug || "report"}.pdf`);
}
