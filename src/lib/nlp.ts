import type { WorkloadInput } from "./types";

/**
 * Deterministic natural-language parser used when HF_API_TOKEN is not set
 * (or if the free Hugging Face endpoint times out / rate-limits).
 * Zero cost, zero external dependencies.
 */
export function parseWorkloadDeterministically(text: string): WorkloadInput {
  const lower = text.toLowerCase();

  // Extract users
  let users = 250;
  const userMatch = lower.match(/(\d[\d,]*)\s*(?:k)?\s*(?:users|students|employees|customers|seats|people|staff)/);
  if (userMatch) {
    const raw = parseInt(userMatch[1].replace(/,/g, ""), 10);
    const hasK = /k\s*(?:users|students|employees|customers|seats|people|staff)/.test(userMatch[0]);
    if (Number.isFinite(raw) && raw > 0) users = hasK ? raw * 1000 : raw;
  }

  // Extract storage (TB or GB)
  let storageGb = 500;
  const storageMatch = lower.match(/(\d+(?:\.\d+)?)\s*(tb|gb)\s*(?:of\s*)?(?:storage|disk|data|database|db|files)?/);
  if (storageMatch) {
    const val = parseFloat(storageMatch[1]);
    storageGb = storageMatch[2] === "tb" ? Math.round(val * 1000) : Math.round(val);
  }

  // Extract egress / transfer out
  let dataOutGb = 400;
  const egressMatch = lower.match(/(\d+(?:\.\d+)?)\s*(tb|gb)\s*(?:of\s*)?(?:egress|transfer|bandwidth|data[\s-]*out|traffic)/);
  if (egressMatch) {
    const val = parseFloat(egressMatch[1]);
    dataOutGb = egressMatch[2] === "tb" ? Math.round(val * 1000) : Math.round(val);
  }

  // Extract peak RPS
  let peakRps = 320;
  const rpsMatch = lower.match(/(\d[\d,]*)\s*(?:req\/s|rps|requests?\s*(?:per|\/)\s*sec(?:ond)?)/);
  if (rpsMatch) {
    const raw = parseInt(rpsMatch[1].replace(/,/g, ""), 10);
    if (Number.isFinite(raw) && raw > 0) peakRps = raw;
  }

  const needsOsControl =
    /(?:os[\s-]*(?:level|control|access)|full\s*os|root access|kernel|custom os|docker host|bare metal|linux vm|windows server|legacy|gpu driver)/.test(
      lower,
    );
  const dataMustStayOnCampus =
    /(?:on[\s-]*campus|on[\s-]*prem|private|residency|must stay local|confidential|compliance|campus server|local data)/.test(
      lower,
    );
  const isCommunityWorkload =
    /(?:consortium|multi[\s-]*college|partner colleges|community cloud|shared university|aktu shared)/.test(
      lower,
    );

  // Shape 24-hour traffic curve based on domain hints
  let normalizedShape: number[];
  if (/(?:food|delivery|restaurant|zomato|swiggy|order|lunch|dinner)/.test(lower)) {
    normalizedShape = [
      0.06, 0.04, 0.03, 0.02, 0.03, 0.05, 0.08, 0.14, 0.2, 0.24, 0.36, 0.58,
      0.92, 0.84, 0.42, 0.26, 0.24, 0.35, 0.68, 1.0, 0.94, 0.6, 0.28, 0.14,
    ];
  } else if (/(?:exam|result|burst|flash|sale|ticket|surge)/.test(lower)) {
    normalizedShape = [
      0.03, 0.02, 0.02, 0.02, 0.03, 0.05, 0.1, 0.18, 0.38, 0.78, 1.0, 0.62,
      0.34, 0.72, 0.94, 0.54, 0.28, 0.18, 0.14, 0.12, 0.1, 0.08, 0.05, 0.03,
    ];
  } else if (/(?:24\/7|steady|constant|iot|sensor|telemetry|monitoring)/.test(lower)) {
    normalizedShape = Array.from({ length: 24 }, (_, h) =>
      h >= 8 && h <= 20 ? 0.92 : 0.72,
    );
  } else {
    // Daytime campus / office curve
    normalizedShape = [
      0.08, 0.06, 0.05, 0.05, 0.07, 0.12, 0.22, 0.42, 0.72, 0.94, 1.0, 0.92,
      0.78, 0.88, 0.96, 0.86, 0.68, 0.48, 0.36, 0.28, 0.22, 0.16, 0.12, 0.09,
    ];
  }

  const trafficCurve = normalizedShape.map((ratio) =>
    Math.max(1, Math.round(ratio * peakRps)),
  );

  // Build concise name
  const cleaned = text.trim().replace(/\s+/g, " ");
  const titleWords = cleaned.split(" ").slice(0, 6).join(" ");
  const name =
    titleWords.length > 3
      ? `${titleWords[0].toUpperCase()}${titleWords.slice(1)}${cleaned.split(" ").length > 6 ? "…" : ""}`
      : "AI-Parsed Workload";

  return {
    name,
    users: Math.min(Math.max(users, 1), 1_000_000),
    trafficCurve,
    storageGb: Math.max(0, storageGb),
    dataOutGb: Math.max(0, dataOutGb),
    needsOsControl,
    dataMustStayOnCampus,
    isCommunityWorkload,
    vmSize: "auto",
  };
}
