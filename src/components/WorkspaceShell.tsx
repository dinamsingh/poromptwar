import Link from "next/link";
import {
  BarChart3,
  Bell,
  ChevronRight,
  ClipboardList,
  FileCheck2,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  User,
} from "lucide-react";
import type { Role } from "@/lib/types";
import { ROLES, type ActFn } from "./view-types";

export type WorkspaceNav =
  | "workspace"
  | "verify"
  | "account"
  | "review"
  | "transparency"
  | "notifications";

const NAV_ITEMS: {
  id: WorkspaceNav;
  href: string;
  label: string;
  icon: typeof FileCheck2;
}[] = [
  { id: "workspace", href: "/", label: "Offer workspace", icon: FileCheck2 },
  { id: "review", href: "/review", label: "Review queue", icon: ClipboardList },
  {
    id: "transparency",
    href: "/transparency",
    label: "Transparency",
    icon: BarChart3,
  },
  {
    id: "notifications",
    href: "/notifications",
    label: "Notifications",
    icon: Bell,
  },
  { id: "verify", href: "/verify", label: "Public verify", icon: ScanLine },
  { id: "account", href: "/account", label: "Account", icon: User },
];

export function WorkspaceShell({
  role,
  hasData,
  busy,
  account,
  accountRoleLabel,
  act,
  activeNav = "workspace",
  children,
}: {
  role: Role;
  hasData: boolean;
  busy: boolean;
  account: {
    user?: { email: string } | null;
    profile?: { role?: string };
  } | null;
  accountRoleLabel: string;
  act: ActFn;
  activeNav?: WorkspaceNav;
  children: React.ReactNode;
}) {
  return (
    <div className="shell">
      <a className="skiplink" href="#main-content">
        Skip to main content
      </a>
      <aside className="sidebar">
        <Link className="brand" href="/">
          <span className="brandmark">
            <ShieldCheck size={22} aria-hidden="true" />
          </span>
          OfferTrust<span className="branddot">.</span>
        </Link>
        <div className="workspace">
          <span className="workspaceicon">OT</span>
          <div>
            Demo workspace<small>Fictional organizations</small>
          </div>
          <span className="online" aria-hidden="true" />
        </div>
        <div className="navlabel">WORKSPACE</div>
        <nav aria-label="Workspace navigation" className="navlist">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <Link
                key={item.id}
                className={`navitem${active ? " active" : ""}`}
                href={item.href}
                {...(active ? { "aria-current": "page" as const } : {})}
              >
                <Icon size={18} aria-hidden="true" />
                {item.label}
                <ChevronRight size={14} aria-hidden="true" />
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="smallshield">
            <ShieldCheck size={24} aria-hidden="true" />
          </div>
          <strong>Trust travels with you.</strong>
          <p>
            Your offer. Your permission.
            <br />
            Your next move.
          </p>
          <div className="sidebarfine">BUILT FOR PROMPTWARS 2026</div>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <span>
            Workspace <ChevronRight size={13} aria-hidden="true" />{" "}
            <strong>
              {hasData ? ROLES.find((r) => r.id === role)?.label : "Overview"}
            </strong>
          </span>
          <div className="topright">
            <span className="fiction">
              <span aria-hidden="true" />
              Fictional demo data
            </span>
            {account?.user ? (
              <Link
                className="accountpill"
                href="/account"
                aria-label={`Signed in as ${account.user.email}, role ${accountRoleLabel}`}
              >
                <User size={13} aria-hidden="true" />
                <span className="accountemail">{account.user.email}</span>
                <span>· {accountRoleLabel}</span>
              </Link>
            ) : (
              <Link
                className="iconbutton accountlink"
                href="/account"
                aria-label="Account / Sign in"
              >
                <User size={15} aria-hidden="true" />
                <span>Account / Sign in</span>
              </Link>
            )}
            {hasData && (
              <button
                className="iconbutton"
                disabled={busy}
                onClick={() =>
                  void act(
                    { action: "restart" },
                    "A new isolated scenario is ready.",
                  )
                }
                title="Restart demo"
              >
                <RefreshCw size={15} aria-hidden="true" />
                <span>Restart demo</span>
              </button>
            )}
            <span className="avatar" aria-hidden="true">
              {role === "candidate" ? "AS" : "OT"}
            </span>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
