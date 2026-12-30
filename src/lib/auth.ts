import crypto from "node:crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "cloudwise_session";

function getAuthSecret(): string {
  const envSecret = process.env.AUTH_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) return envSecret;
  // Stateless fallback derived from DB URL so deployments never store in-memory sessions
  const seed = process.env.DATABASE_URL?.trim() || "cloudwise-abes-hackathon-2026-dev";
  return crypto.createHash("sha256").update(`cloudwise:${seed}`).digest("hex");
}

export function getEvaluatorCredentials(): { email: string; password: string } {
  return {
    email: process.env.EVALUATOR_EMAIL?.trim() || "evaluator@abes.edu",
    password: process.env.EVALUATOR_PASSWORD?.trim() || "CloudWise@2026",
  };
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyCredentials(email: string, password: string): boolean {
  const expected = getEvaluatorCredentials();
  return (
    safeEqual(email.trim().toLowerCase(), expected.email.toLowerCase()) &&
    safeEqual(password, expected.password)
  );
}

export interface SessionPayload {
  email: string;
  role: "evaluator";
  exp: number;
}

export function signSessionToken(email: string): string {
  const payload: SessionPayload = {
    email,
    role: "evaluator",
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");
  if (!safeEqual(sig, expectedSig)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as SessionPayload;
    if (!payload.email || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export async function getCurrentSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE_NAME)?.value);
}
