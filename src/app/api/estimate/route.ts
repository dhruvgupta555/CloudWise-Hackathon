import { NextRequest, NextResponse } from "next/server";
import { runCloudWiseEstimate } from "@/lib/engine";
import { workloadSchema } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload. Send a valid workload object." },
      { status: 400 },
    );
  }

  const parsed = workloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Workload validation failed",
        details: parsed.error.issues.map((issue) => ({
          field: issue.path.join(".") || "workload",
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  const estimate = runCloudWiseEstimate(parsed.data);
  return NextResponse.json(
    {
      workload: parsed.data,
      ...estimate,
    },
    { status: 200 },
  );
}
