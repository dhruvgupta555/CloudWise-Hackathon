"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Copy, GitCompareArrows } from "lucide-react";

export function ScenarioShareActions({ scenarioId }: { scenarioId: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const url = `${window.location.origin}/scenario/${encodeURIComponent(scenarioId)}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <>
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition cursor-pointer"
      >
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        {copied ? "Link Copied" : "Copy Share URL"}
      </button>
      <Link
        href={`/compare?a=${encodeURIComponent(scenarioId)}`}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition"
      >
        <GitCompareArrows className="h-3.5 w-3.5" />
        Compare
      </Link>
    </>
  );
}
