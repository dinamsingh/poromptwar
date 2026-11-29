import { supabaseUrl, supabaseClientKey } from "./supabase/config";
/** Server-only production configuration. A demo persona never enables live access. */
export function liveAuthConfigured() {
  if (
    process.env.PRIVATE_AUTH_ENABLED !== "true" ||
    !supabaseUrl() ||
    !supabaseClientKey() ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY ||
    !process.env.AUTH_SITE_URL
  )
    return false;
  try {
    const site = new URL(process.env.AUTH_SITE_URL);
    const provider = new URL(supabaseUrl()!);
    const local = (u: URL) =>
      process.env.NODE_ENV !== "production" &&
      ["localhost", "127.0.0.1"].includes(u.hostname) &&
      u.protocol === "http:";
    return (
      (site.protocol === "https:" || local(site)) &&
      (provider.protocol === "https:" || local(provider)) &&
      !site.username &&
      !site.password &&
      site.pathname === "/" &&
      !site.search &&
      !site.hash &&
      allowedMutationOrigin(site.origin)
    );
  } catch {
    return false;
  }
}
export function allowedMutationOrigin(origin: string | null) {
  return (
    origin !== null &&
    (process.env.APP_ORIGIN || "http://localhost:3000")
      .split(",")
      .map((x) => x.trim())
      .includes(origin)
  );
}
