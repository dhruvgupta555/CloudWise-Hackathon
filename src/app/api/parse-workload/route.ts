import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseWorkloadDeterministically } from "@/lib/nlp";
import { workloadSchema } from "@/lib/types";

export const dynamic = "force-dynamic";

const promptSchema = z.object({
  prompt: z.string().trim().min(5, "Please describe your workload in at least 5 characters.").max(1000),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = promptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid prompt." },
      { status: 400 },
    );
  }

  const text = parsed.data.prompt;
  const hfToken = process.env.HF_API_TOKEN?.trim();
  const hfModel = process.env.HF_MODEL?.trim() || "Qwen/Qwen2.5-7B-Instruct";

  if (hfToken) {
    try {
      const systemPrompt =
        'Convert the user workload description into STRICT JSON with keys: name (string), users (integer), trafficCurve (array of 24 non-negative integers representing req/s for hours 0..23), storageGb (number), dataOutGb (number), needsOsControl (boolean), dataMustStayOnCampus (boolean), isCommunityWorkload (boolean). Return ONLY raw JSON without markdown fences.';

      const res = await fetch("https://router.huggingface.co/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${hfToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: hfModel,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: text },
          ],
          temperature: 0.1,
          max_tokens: 500,
        }),
        signal: AbortSignal.timeout(10_000),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const raw = data.choices?.[0]?.message?.content?.trim() ?? "";
        const jsonMatch = raw.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const candidate = JSON.parse(jsonMatch[0]);
          const validated = workloadSchema.safeParse({ ...candidate, vmSize: "auto" });
          if (validated.success) {
            return NextResponse.json({
              workload: validated.data,
              parser: "huggingface",
              model: hfModel,
            });
          }
        }
      }
    } catch (err) {
      console.warn("Hugging Face parse fallback triggered:", err);
    }
  }

  const fallbackWorkload = parseWorkloadDeterministically(text);
  return NextResponse.json({
    workload: fallbackWorkload,
    parser: "built-in-nlp",
    model: "deterministic-rules",
  });
}
