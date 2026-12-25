"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  ChartNoAxesColumn,
  ChevronRight,
  FilePlus2,
  FileText,
  FileUser,
  History,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PenLine,
  ScanText,
  Settings2,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { Brand } from "./brand";
import { Appearance } from "./appearance";
import { Tooltip } from "@/components/ui/menus";
import { hasUnsavedWork, useWorkspaceStore } from "@/stores/workspace-store";
const navigation = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "New analysis", href: "/dashboard/analyze", icon: FilePlus2 },
  { label: "Results", href: "/dashboard/results", icon: ScanText },
  {
    label: "Skill insights",
    href: "/dashboard/skills",
    icon: ChartNoAxesColumn,
  },
  { label: "Resume optimizer", href: "/dashboard/optimizer", icon: PenLine },
  {
    label: "Tailored resume",
    href: "/dashboard/tailored-resume",
    icon: FileUser,
  },
  { label: "Cover letters", href: "/dashboard/cover-letter", icon: FileText },
  { label: "Analysis history", href: "/dashboard/history", icon: History },
  { label: "Settings", href: "/dashboard/settings", icon: Settings2 },
];
function Sidebar({
  compact,
  onClose,
}: {
  compact: boolean;
  onClose?: () => void;
}) {
  const path = usePathname();
  const resetWorkspace = useWorkspaceStore((state) => state.resetWorkspace);
  return (
    <>
      <div className="brand-row">
        <Brand />
        {onClose && (
          <button
            className="icon-btn"
            onClick={onClose}
            aria-label="Close navigation"
          >
            <X />
          </button>
        )}
      </div>
      <nav aria-label="Workspace navigation">
        {navigation.map(({ label, href, icon: Icon }, i) => {
          const item = (
            <Link
              href={href}
              className="nav-link"
              aria-label={label}
              aria-current={path === href ? "page" : undefined}
              onClick={(event) => {
                // A modified click opens another tab and leaves this one alone.
                if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                if (href === "/dashboard/analyze") {
                  if (
                    hasUnsavedWork(useWorkspaceStore.getState()) &&
                    !confirm(
                      "Start a new analysis? This clears the current resume, job description, tailored resume and cover letter. Saved reports stay in Analysis history.",
                    )
                  ) {
                    event.preventDefault();
                    return;
                  }
                  resetWorkspace();
                }
                onClose?.();
              }}
            >
              <Icon size={18} />
              <span className="nav-text">{label}</span>
            </Link>
          );
          return (
            <div key={href}>
              {(i === 0 || i === 2 || i === 5) && (
                <p className="nav-group">
                  {i === 0 ? (
                    "Workspace"
                  ) : i === 2 ? (
                    "Analysis tools"
                  ) : (
                    <>Workspace tools</>
                  )}
                </p>
              )}
              {compact ? <Tooltip label={label}>{item}</Tooltip> : item}
            </div>
          );
        })}
      </nav>
      <div className="sidebar-bottom">
        <Link
          href="/privacy"
          onClick={onClose}
          className="nav-link"
          title="Privacy information"
          aria-label="Privacy information"
        >
          <ShieldCheck size={18} />
          <span className="nav-text">Privacy information</span>
          <ArrowUpRight size={14} className="end" />
        </Link>
        <div className="guest">
          <span className="avatar">
            <UserRound size={18} />
          </span>
          <div className="guest-text">
            <strong>Guest workspace</strong>
            <small>Personal workspace</small>
          </div>
        </div>
      </div>
    </>
  );
}
export function Shell({ children }: { children: ReactNode }) {
  const [compact, setCompact] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 881px)");
    const close = () => {
      if (desktop.matches) drawer.current?.close();
    };
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);
  const path = usePathname();
  const current =
    navigation.find((n) => n.href === path)?.label ??
    (path.startsWith("/dashboard/history/") ? "Saved report" : "Workspace");
  return (
    <div className={"shell" + (compact ? " compact" : "")}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <aside className="desktop-sidebar">
        <Sidebar compact={compact} />
      </aside>
      <dialog
        ref={drawer}
        className="drawer"
        aria-label="Workspace navigation"
        onClick={(e) => {
          if (e.target === e.currentTarget) drawer.current?.close();
        }}
      >
        <div className="drawer-inner">
          <Sidebar compact={false} onClose={() => drawer.current?.close()} />
        </div>
      </dialog>
      <div className="workspace">
        <header className="topbar">
          <button
            className="icon-btn desktop-toggle"
            aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!compact}
            onClick={() => setCompact(!compact)}
          >
            {compact ? (
              <PanelLeftOpen size={18} />
            ) : (
              <PanelLeftClose size={18} />
            )}
          </button>
          <button
            className="icon-btn mobile-toggle"
            onClick={() => drawer.current?.showModal()}
            aria-label="Open navigation"
          >
            <Menu size={21} />
          </button>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/dashboard">Workspace</Link>
            <ChevronRight size={13} />
            <span aria-current="page">{current}</span>
          </nav>
          <Appearance />
        </header>
        <main tabIndex={-1} id="main" className="content">
          {children}
        </main>
      </div>
    </div>
  );
}
