import { NextResponse } from "next/server";
import { PROJECT_META } from "@/config/system";

export const dynamic = "force-dynamic";

export async function GET() {
  const rollNo = process.env.ROLL_NO?.trim() || PROJECT_META.defaultRollNo;
  const commit =
    process.env.VERCEL_GIT_COMMIT_SHA?.trim().slice(0, 7) ||
    process.env.COMMIT_SHA?.trim().slice(0, 7) ||
    "dev";

  return NextResponse.json(
    {
      roll_no: rollNo,
      problem: PROJECT_META.problemNumber,
      commit,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
