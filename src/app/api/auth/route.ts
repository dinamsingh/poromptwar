import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sessionClient, authRateLimit } from "@/lib/supabase/server";
import { liveAuthConfigured, allowedMutationOrigin } from "@/lib/live-config";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
const input = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("signin"),
    email: z.email().max(254),
    password: z.string().min(1).max(128),
  }),
  z.object({
    action: z.literal("signup"),
    email: z.email().max(254),
    password: z.string().min(12).max(128),
  }),
  z.object({ action: z.literal("signout") }),
]);
export async function GET() {
  if (!liveAuthConfigured()) return json({ enabled: false, user: null }, 503);
  try {
    const db = await sessionClient();
    const {
      data: { user },
      error,
    } = await db.auth.getUser();
    if (error || !user || !user.email_confirmed_at)
      return json({ enabled: true, user: null }, 401);
    // Only trusted database records may supply roles; never expose or use user_metadata as authority.
    const { data: profile, error: profileError } = await db
      .from("profiles")
      .select("id,display_name,request_code,role")
      .eq("id", user.id)
      .single();
    if (profileError) {
      // Databases without migration 0005 have no role column yet; fall back
      // to the legacy columns and the candidate default instead of failing
      // sign-in for accounts created before the migration is applied.
      const legacy = await db
        .from("profiles")
        .select("id,display_name,request_code")
        .eq("id", user.id)
        .single();
      if (legacy.error)
        return json(
          {
            error: "Account provisioning is incomplete. Contact the operator.",
          },
          503,
        );
      return json({
        enabled: true,
        user: { id: user.id, email: user.email },
        profile: { ...legacy.data, role: "candidate" },
      });
    }
    return json({
      enabled: true,
      user: { id: user.id, email: user.email },
      profile,
    });
  } catch {
    return json({ error: "Authentication service unavailable." }, 503);
  }
}
export async function POST(req: NextRequest) {
  if (!allowedMutationOrigin(req.headers.get("origin")))
    return json({ error: "Request origin rejected." }, 403);
  if (!liveAuthConfigured())
    return json({ error: "Private authentication is not enabled." }, 503);
  try {
    // Bound streaming input, including requests without Content-Length. No document/password logging.
    const reader = req.body?.getReader();
    let size = 0;
    const parts: Uint8Array[] = [];
    if (reader) {
      while (true) {
        const p = await reader.read();
        if (p.done) break;
        size += p.value.length;
        if (size > 4096) {
          await reader.cancel();
          return json({ error: "Request too large." }, 413);
        }
        parts.push(p.value);
      }
    }
    const body = input.parse(JSON.parse(Buffer.concat(parts).toString("utf8")));
    if (
      body.action === "signup" &&
      process.env.PRIVATE_SIGNUP_ENABLED !== "true"
    )
      return json(
        { error: "Registration is invite-only. Contact the operator." },
        403,
      );
    const db = await sessionClient();
    if (body.action === "signout") {
      const { error } = await db.auth.signOut();
      return error
        ? json({ error: "Sign out failed. Please retry." }, 503)
        : json({ status: "Signed out" });
    }
    await authRateLimit(body.email);
    if (body.action === "signin") {
      const { data, error } = await db.auth.signInWithPassword({
        email: body.email,
        password: body.password,
      });
      if (error || !data.user?.email_confirmed_at) {
        if (data.session) await db.auth.signOut();
        return json(
          {
            error:
              "Unable to sign in. Check credentials and email confirmation.",
          },
          401,
        );
      }
      return json({ status: "Signed in" });
    }
    const { data, error } = await db.auth.signUp({
      email: body.email,
      password: body.password,
      options: {
        emailRedirectTo: new URL(
          "/auth/callback",
          process.env.AUTH_SITE_URL!,
        ).toString(),
      },
    });
    if (error)
      return json(
        { error: "Registration could not be completed. Try again later." },
        400,
      );
    if (data.session) await db.auth.signOut(); // Confirmation must be enabled in the provider too.
    return json({
      status:
        "If registration is available, check your email to confirm your account.",
    });
  } catch (e) {
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return json(
        {
          error:
            "Enter a valid email and password; new passwords need at least 12 characters.",
        },
        400,
      );
    const text = e instanceof Error ? e.message : "";
    if (text === "Too many attempts. Try again later.")
      return json({ error: text }, 429);
    return json(
      {
        error:
          "Authentication protection or provider unavailable. Please retry later.",
      },
      503,
    );
  }
}
