import { randomUUID } from "node:crypto";
import { normalizeState } from "./state";
import type { Notification, Role, State } from "../types";

export function notify(
  s: State,
  recipientRole: Role,
  title: string,
  body: string,
): Notification {
  normalizeState(s);
  const item: Notification = {
    id: randomUUID(),
    recipientRole,
    title,
    body,
    read: false,
    at: new Date().toISOString(),
  };
  s.notifications!.push(item);
  return item;
}

export function markNotificationsRead(s: State) {
  normalizeState(s);
  let updated = 0;
  for (const n of s.notifications!) {
    if (n.recipientRole === s.role && !n.read) {
      n.read = true;
      updated++;
    }
  }
  return { updated };
}
