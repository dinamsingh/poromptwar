import { test } from "node:test";
import assert from "node:assert/strict";
import {
  liveAuthConfigured,
  allowedMutationOrigin,
} from "../src/lib/live-config";
test("live auth accepts http localhost outside production and rejects malformed urls", () => {
  const names = [
    "PRIVATE_AUTH_ENABLED",
    "SUPABASE_URL",
    "SUPABASE_PUBLISHABLE_KEY",
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "AUTH_SITE_URL",
    "APP_ORIGIN",
  ] as const;
  const saved = Object.fromEntries(names.map((n) => [n, process.env[n]]));
  const savedNodeEnv = process.env.NODE_ENV;
  const env = process.env as Record<string, string | undefined>;
  try {
    for (const n of names) delete process.env[n];
    process.env.PRIVATE_AUTH_ENABLED = "true";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost:54321";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-only-placeholder";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only-placeholder";
    process.env.AUTH_SITE_URL = "http://localhost:3000";
    process.env.APP_ORIGIN = "http://localhost:3000";
    env.NODE_ENV = "test";
    assert.equal(liveAuthConfigured(), true);
    // Malformed site URL fails closed.
    process.env.AUTH_SITE_URL = "not-a-url";
    assert.equal(liveAuthConfigured(), false);
    // Username in the site URL is rejected.
    process.env.AUTH_SITE_URL = "https://user@offers.example.org";
    assert.equal(liveAuthConfigured(), false);
    // Non-root path is rejected.
    process.env.AUTH_SITE_URL = "https://offers.example.org/extra";
    assert.equal(liveAuthConfigured(), false);
  } finally {
    for (const n of names) {
      if (saved[n] === undefined) delete process.env[n];
      else process.env[n] = saved[n];
    }
    if (savedNodeEnv === undefined) delete env.NODE_ENV;
    else env.NODE_ENV = savedNodeEnv;
  }
});

test("live auth requires explicit enablement and every provider setting; configured origin comparison is exact", () => {
  const names = [
    "PRIVATE_AUTH_ENABLED",
    "SUPABASE_URL",
    "SUPABASE_PUBLISHABLE_KEY",
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "AUTH_SITE_URL",
    "APP_ORIGIN",
  ] as const;
  const saved = Object.fromEntries(names.map((n) => [n, process.env[n]]));
  try {
    for (const n of names) delete process.env[n];
    assert.equal(liveAuthConfigured(), false);
    process.env.PRIVATE_AUTH_ENABLED = "true";
    assert.equal(liveAuthConfigured(), false);
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-only-placeholder";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only-placeholder";
    process.env.AUTH_SITE_URL = "https://offers.example.org";
    process.env.APP_ORIGIN = "https://offers.example.org";
    assert.equal(liveAuthConfigured(), true);
    process.env.AUTH_SITE_URL = "https://offers.example.org/attacker-path";
    assert.equal(liveAuthConfigured(), false);
    process.env.AUTH_SITE_URL = "https://offers.example.org";
    process.env.PRIVATE_AUTH_ENABLED = "false";
    assert.equal(liveAuthConfigured(), false);
    process.env.APP_ORIGIN = "https://offers.example.org,http://localhost:3000";
    assert.equal(allowedMutationOrigin("https://offers.example.org"), true);
    assert.equal(
      allowedMutationOrigin("https://offers.example.org.evil.test"),
      false,
    );
    assert.equal(allowedMutationOrigin(null), false);
  } finally {
    for (const n of names) {
      if (saved[n] === undefined) delete process.env[n];
      else process.env[n] = saved[n];
    }
  }
});
