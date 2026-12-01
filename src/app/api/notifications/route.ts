import { NextRequest } from "next/server";
import { demoState } from "@/lib/demo-session";
import { privateJson } from "@/lib/http";
import { Denied } from "@/lib/domain/state";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/notifications — the current demo persona's notifications.
 * The list is filtered to the caller's role by construction (the same
 * filter the dashboard view applies), so one persona never sees another
 * persona's notifications. Marking read still goes through the existing
 * `readNotifications` demo action, which is role-scoped the same way.
 */
export async function GET(req: NextRequest) {
  try {
    const s = await demoState(req);
    const notifications = (s.notifications ?? []).filter(
      (n) => n.recipientRole === s.role,
    );
    return privateJson({
      role: s.role,
      notifications,
      unreadNotifications: notifications.filter((n) => !n.read).length,
    });
  } catch (e) {
    if (e instanceof Denied) return privateJson({ error: e.message }, 403);
    return privateJson({ error: "Notifications could not be loaded." }, 400);
  }
}
