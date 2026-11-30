import { Bell } from "lucide-react";
import type { Notification } from "@/lib/types";
import type { ActFn } from "./view-types";

export function NotificationCenter({
  notifications,
  unreadCount,
  busy,
  act,
}: {
  notifications?: Notification[];
  unreadCount?: number;
  busy: boolean;
  act: ActFn;
}) {
  if (!notifications) return null;
  const unread = unreadCount ?? notifications.filter((n) => !n.read).length;

  return (
    <section className="panel notifications" aria-label="Notifications">
      <div className="section-heading">
        <h2>
          <Bell size={18} />
          Notifications
          {unread > 0 && (
            <span className="pill green" style={{ marginLeft: 8 }}>
              {unread} unread
            </span>
          )}
        </h2>
        {unread > 0 && (
          <button
            className="secondary"
            disabled={busy}
            onClick={() =>
              void act(
                { action: "readNotifications" },
                "Notifications marked as read.",
              )
            }
          >
            Mark all read
          </button>
        )}
      </div>
      {notifications.length === 0 ? (
        <p className="muted">
          Verification updates, consent requests, and moderation decisions for
          this role appear here.
        </p>
      ) : (
        <ol className="notiflist">
          {[...notifications]
            .reverse()
            .slice(0, 8)
            .map((n) => (
              <li key={n.id} className={n.read ? "read" : "unread"}>
                <div>
                  <strong>{n.title}</strong>
                  <p>{n.body}</p>
                </div>
                <span className={`pill ${n.read ? "" : "green"}`}>
                  {n.read ? "Read" : "New"}
                </span>
              </li>
            ))}
        </ol>
      )}
    </section>
  );
}
