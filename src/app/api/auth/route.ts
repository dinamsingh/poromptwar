import { NextRequest } from "next/server";
import { z } from "zod";
import { sessionClient, authRateLimit } from "@/lib/supabase/server";
import { liveAuthConfigured, allowedMutationOrigin } from "@/lib/live-config";
import { privateJson, readBoundedBody } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
  if (!liveAuthConfigured())
    return privateJson({ enabled: false, user: null }, 503);
  try {
    const db = await sessionClient();
    const {
      data: { user },
      error,
    } = await db.auth.getUser();
    if (error || !user || !user.email_confirmed_at)
      return privateJson({ enabled: true, user: null }, 401);
    const { data: profile, error: profileError } = await db
      .from("profiles")
      .select("id,display_name,request_code,role")
      .eq("id", user.id)
      .single();
    if (profileError) {
      const legacy = await db
        .from("profiles")
        .select("id,display_name,request_code")
        .eq("id", user.id)
        .single();
      if (legacy.error)
        return privateJson(
          {
            error: "Account provisioning is incomplete. Contact the operator.",
          },
          503,
        );
      return privateJson({
        enabled: true,
        user: { id: user.id, email: user.email },
        profile: { ...legacy.data, role: "candidate" },
      });
    }
    return privateJson({
      enabled: true,
      user: { id: user.id, email: user.email },
      profile,
    });
  } catch {
    return privateJson({ error: "Authentication service unavailable." }, 503);
  }
}

export async function POST(req: NextRequest) {
  if (!allowedMutationOrigin(req.headers.get("origin")))
    return privateJson({ error: "Request origin rejected." }, 403);
  if (!liveAuthConfigured())
    return privateJson(
      { error: "Private authentication is not enabled." },
      503,
    );
  try {
    const raw = await readBoundedBody(req, 4096);
    if (!raw) return privateJson({ error: "Request too large." }, 413);
    const body = input.parse(JSON.parse(raw.toString("utf8")));
    if (
      body.action === "signup" &&
      process.env.PRIVATE_SIGNUP_ENABLED !== "true"
    )
      return privateJson(
        { error: "Registration is invite-only. Contact the operator." },
        403,
      );
    const db = await sessionClient();
    if (body.action === "signout") {
      const { error } = await db.auth.signOut();
      return error
        ? privateJson({ error: "Sign out failed. Please retry." }, 503)
        : privateJson({ status: "Signed out" });
    }
    await authRateLimit(body.email);
    if (body.action === "signin") {
      const { data, error } = await db.auth.signInWithPassword({
        email: body.email,
        password: body.password,
      });
      if (error || !data.user?.email_confirmed_at) {
        if (data.session) await db.auth.signOut();
        return privateJson(
          {
            error:
              "Unable to sign in. Check credentials and email confirmation.",
          },
          401,
        );
      }
      return privateJson({ status: "Signed in" });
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
      return privateJson(
        { error: "Registration could not be completed. Try again later." },
        400,
      );
    if (data.session) await db.auth.signOut();
    return privateJson({
      status:
        "If registration is available, check your email to confirm your account.",
    });
  } catch (e) {
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return privateJson(
        {
          error:
            "Enter a valid email and password; new passwords need at least 12 characters.",
        },
        400,
      );
    const text = e instanceof Error ? e.message : "";
    if (text === "Too many attempts. Try again later.")
      return privateJson({ error: text }, 429);
    return privateJson(
      {
        error:
          "Authentication protection or provider unavailable. Please retry later.",
      },
      503,
    );
  }
}
