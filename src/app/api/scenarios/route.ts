import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth";
import { createScenario, isDatabaseConfigured, listScenarios } from "@/lib/db";
import { runCloudWiseEstimate } from "@/lib/engine";
import { workloadSchema } from "@/lib/types";

export const dynamic = "force-dynamic";

const createScenarioSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120).optional(),
  description: z.string().trim().max(400).optional(),
  workload: workloadSchema,
});

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Database is not configured. Set DATABASE_URL (Neon or Supabase PostgreSQL) in environment variables.",
        scenarios: [],
      },
      { status: 503 },
    );
  }

  try {
    const scenarios = await listScenarios();
    return NextResponse.json({ scenarios }, { status: 200 });
  } catch (err) {
    console.error("GET /api/scenarios failed:", err);
    return NextResponse.json(
      { error: "Unable to load scenarios from database. Please check DATABASE_URL." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Database is not configured. Set DATABASE_URL (Neon or Supabase PostgreSQL) in environment variables to save scenarios.",
      },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const parsed = createScenarioSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid scenario payload",
        details: parsed.error.issues.map((i) => ({
          field: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 },
    );
  }

  try {
    const session = await getCurrentSession();
    const workload = parsed.data.workload;
    const estimate = runCloudWiseEstimate(workload);
    const saved = await createScenario({
      title: parsed.data.title || workload.name,
      description: parsed.data.description || "",
      workload,
      estimate,
      createdBy: session?.email || "guest",
    });

    return NextResponse.json(
      {
        scenario: saved,
        sharePath: `/scenario/${saved.id}`,
      },
      { status: 201 },
    );
  } catch (err) {
    console.error("POST /api/scenarios failed:", err);
    return NextResponse.json(
      { error: "Failed to save scenario to database." },
      { status: 500 },
    );
  }
}
