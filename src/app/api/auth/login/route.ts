import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyCredentials,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid credentials." },
      { status: 400 },
    );
  }

  if (!verifyCredentials(parsed.data.email, parsed.data.password)) {
    return NextResponse.json(
      { error: "Invalid email or password. Use the evaluator demo account shown on the login page." },
      { status: 401 },
    );
  }

  const token = signSessionToken(parsed.data.email.trim().toLowerCase());
  const response = NextResponse.json(
    {
      authenticated: true,
      user: { email: parsed.data.email.trim().toLowerCase(), role: "evaluator" },
    },
    { status: 200 },
  );

  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return response;
}
