import { NextRequest, NextResponse } from "next/server";
import { deleteScenarioById, getScenarioById, isDatabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured (missing DATABASE_URL)." },
      { status: 503 },
    );
  }

  const { id } = await context.params;
  if (!id || id.length > 100) {
    return NextResponse.json({ error: "Invalid scenario ID." }, { status: 400 });
  }

  try {
    const scenario = await getScenarioById(id);
    if (!scenario) {
      return NextResponse.json({ error: "Scenario not found." }, { status: 404 });
    }
    return NextResponse.json({ scenario }, { status: 200 });
  } catch (err) {
    console.error("GET /api/scenarios/[id] failed:", err);
    return NextResponse.json(
      { error: "Failed to fetch scenario from database." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured (missing DATABASE_URL)." },
      { status: 503 },
    );
  }

  const { id } = await context.params;
  try {
    const deleted = await deleteScenarioById(id);
    if (!deleted) {
      return NextResponse.json({ error: "Scenario not found." }, { status: 404 });
    }
    return NextResponse.json({ deleted: true, id }, { status: 200 });
  } catch (err) {
    console.error("DELETE /api/scenarios/[id] failed:", err);
    return NextResponse.json(
      { error: "Failed to delete scenario." },
      { status: 500 },
    );
  }
}
