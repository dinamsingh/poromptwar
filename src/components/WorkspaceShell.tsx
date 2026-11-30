import Link from "next/link";
import {
  ChevronRight,
  FileCheck2,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  User,
} from "lucide-react";
import type { Role } from "@/lib/types";
import { ROLES, type ActFn } from "./view-types";

export function WorkspaceShell({
  role,
  hasData,
  busy,
  account,
  accountRoleLabel,
  act,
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
          <Link className="navitem active" href="/" aria-current="page">
            <FileCheck2 size={18} aria-hidden="true" />
            Offer workspace
            <ChevronRight size={14} aria-hidden="true" />
          </Link>
          <Link className="navitem" href="/verify">
            <ScanLine size={18} aria-hidden="true" />
            Public verify
            <ChevronRight size={14} aria-hidden="true" />
          </Link>
          <Link className="navitem" href="/account">
            <User size={18} aria-hidden="true" />
            Account
            <ChevronRight size={14} aria-hidden="true" />
          </Link>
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
