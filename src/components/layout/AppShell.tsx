"use client";

import React, { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Bot,
  Briefcase,
  Compass,
  FileBadge2,
  Hammer,
  Map as MapIcon,
  Menu,
  Radar,
  ScrollText,
  Settings,
  Sun,
  WifiOff,
  X,
} from "lucide-react";
import { useCareerOSState, useHealthStatus, useOnlineStatus } from "@/lib/hooks/useAppState";
import { useDialogFocusTrap } from "@/lib/hooks/useDialogFocusTrap";
import { deleteAllData, getOrUpdateSettings } from "@/lib/db/repositories/careerosRepo";
import { NavigatorDock } from "@/components/layout/NavigatorDock";
import { SecondaryButton, useToast } from "@/components/ui/FieldAtlas";

export const NAV_MODULES = [
  { href: "/today", label: "Today", subtitle: "Daily command center", icon: Sun },
  { href: "/discover", label: "Discover", subtitle: "Where should I start?", icon: Compass },
  { href: "/roadmap", label: "Roadmap", subtitle: "What's next?", icon: MapIcon },
  { href: "/learn", label: "Learn & Upskill", subtitle: "What should I learn?", icon: BookOpen },
  { href: "/build", label: "Build & Showcase", subtitle: "What can I create?", icon: Hammer },
  { href: "/opportunities", label: "Opportunities", subtitle: "Where can I participate?", icon: Radar },
  { href: "/identity", label: "Professional Identity", subtitle: "How do I present myself?", icon: FileBadge2 },
  { href: "/jobs", label: "Internships & Jobs", subtitle: "How do I get selected?", icon: Briefcase },
  { href: "/agent", label: "AI Career Agent", subtitle: "Make everything connected", icon: Bot },
  { href: "/ledger", label: "Proof Ledger", subtitle: "Evidence & skill receipts", icon: ScrollText },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const state = useCareerOSState();
  const health = useHealthStatus();
  const online = useOnlineStatus();
  const { pushToast } = useToast();
  const [moreOpen, setMoreOpen] = useState(false);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  const closeMore = useCallback(() => setMoreOpen(false), []);

  useDialogFocusTrap(moreOpen, closeMore, mobileDrawerRef);

  const isSample = Boolean(state.settings?.sampleModeActive || state.profile?.isSample);
  const showConsentBanner =
    state.hydrated && state.settings && !state.settings.aiConsentAccepted;

  const handleClearSample = async () => {
    await deleteAllData();
    pushToast({
      tone: "info",
      title: "Sample data cleared",
      detail: "Starting with a clean local Proof Ledger.",
    });
    router.push("/");
  };

  const handleAcceptConsent = async () => {
    await getOrUpdateSettings({ aiConsentAccepted: true });
    pushToast({ tone: "success", title: "Local ledger & AI disclosure acknowledged" });
  };

  return (
    <div className="min-h-screen bg-paper text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:border-2 focus:border-ink focus:bg-paper focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-ink"
      >
        Skip to main content
      </a>
      {/* Top Field Atlas header */}
      <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-ink bg-paper px-4">
        <div className="flex items-center gap-3">
          <Link href="/" className="font-display text-xl font-bold tracking-tight text-ink">
            CareerOS
          </Link>
          <span className="hidden border border-stone/60 bg-paper-deep px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-soft sm:inline-block">
            Field Atlas · Local-First
          </span>
        </div>

        <div className="flex items-center gap-2.5 text-xs">
          {!online && (
            <span className="inline-flex items-center gap-1 border border-ochre bg-paper-deep px-2 py-1 font-mono text-[11px] text-ochre-text">
              <WifiOff className="h-3.5 w-3.5" /> Offline
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1.5 border px-2 py-1 font-mono text-[11px] ${
              health?.aiConfigured
                ? "border-moss/60 bg-paper-deep text-moss"
                : "border-ochre/60 bg-paper-deep text-ochre-text"
            }`}
            title={
              health?.aiConfigured
                ? "Gemini API key configured on server"
                : "No GEMINI_API_KEY configured — deterministic mode active"
            }
          >
            <span
              className={`h-2 w-2 rounded-full ${
                health?.aiConfigured ? "bg-moss" : "bg-ochre"
              }`}
            />
            {health === null
              ? "Checking AI"
              : health.aiConfigured
                ? "AI Ready"
                : "Deterministic Mode"}
          </span>

          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("careeros:open-agent"))}
            aria-label="Open AI Career Navigator"
            className="inline-flex min-h-[36px] items-center gap-1 border border-ink bg-vermilion px-2.5 py-1 font-mono text-[11px] font-semibold text-paper md:hidden"
          >
            <Bot className="h-3.5 w-3.5" />
            <span>Agent</span>
          </button>

          <Link
            href="/settings"
            aria-label="Privacy and Settings"
            className="inline-flex min-h-[36px] items-center gap-1 border border-ink px-2.5 py-1 font-mono text-[11px] hover:bg-paper-deep"
          >
            <Settings className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Privacy</span>
          </Link>
        </div>
      </header>

      {/* Persistent SAMPLE DATA ribbon */}
      {isSample && (
        <div
          role="region"
          aria-label="Sample data notice"
          className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-ink bg-ochre/20 px-4 py-2 text-xs"
        >
          <div className="flex items-center gap-2">
            <span className="border border-ink bg-ochre px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase text-paper">
              SAMPLE DATA
            </span>
            <span className="font-medium text-ink">
              Viewing fictional student &ldquo;Aarav, SAMPLE&rdquo;. Sample records are excluded from real exports unless requested.
            </span>
          </div>
          <SecondaryButton
            onClick={handleClearSample}
            className="min-h-[32px] px-3 py-1 text-xs"
          >
            Clear and start fresh
          </SecondaryButton>
        </div>
      )}

      {/* First-run ledger + AI consent notice */}
      {showConsentBanner && (
        <div className="no-print border-b border-ink bg-paper-deep px-4 py-3 text-xs">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
            <p className="max-w-3xl text-ink">
              <strong>How CareerOS works:</strong> Your Proof Ledger lives locally in your browser so you never start from zero or share personal data with accounts. Every skill level comes from recorded evidence, not sliders. When you trigger an AI feature, only a compact Context Pack (&lt; 6 KB) is sent to Gemini for grading or drafting.
            </p>
            <SecondaryButton onClick={handleAcceptConsent} className="min-h-[34px] px-3 py-1 text-xs">
              Got it
            </SecondaryButton>
          </div>
        </div>
      )}

      <div className="mx-auto flex max-w-[1440px]">
        {/* Desktop left rail (>= 768px) */}
        <aside
          aria-label="Primary module navigation"
          className="no-print hidden w-64 shrink-0 border-r border-ink bg-paper md:block"
        >
          <nav className="sticky top-14 flex max-h-[calc(100vh-3.5rem)] flex-col justify-between overflow-y-auto p-3">
            <ul className="space-y-1">
              {NAV_MODULES.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  (item.href !== "/today" && pathname.startsWith(`${item.href}/`));
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-[44px] items-start gap-2.5 border px-2.5 py-2 transition-colors ${
                        active
                          ? "border-ink bg-paper-deep font-semibold text-ink shadow-hard-sm"
                          : "border-transparent text-ink-soft hover:border-stone/60 hover:bg-paper-deep/60 hover:text-ink"
                      }`}
                    >
                      <Icon
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          active ? "text-vermilion" : "text-ink-soft"
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-sm leading-tight text-ink">{item.label}</div>
                        <div className="text-[11px] leading-tight text-ink-soft">
                          {item.subtitle}
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="mt-4 border-t border-stone/40 pt-3 text-xs text-ink-soft">
              <div className="flex items-center justify-between px-1">
                <Link href="/about" className="underline hover:text-ink">
                  Scoring &amp; Data Sources
                </Link>
                <Link href="/settings" className="underline hover:text-ink">
                  Export / Backup
                </Link>
              </div>
            </div>
          </nav>
        </aside>

        {/* Main workspace */}
        <main id="main-content" className="min-w-0 flex-1 px-4 pb-28 pt-5 md:px-8 md:pb-12">
          <div className="mx-auto max-w-5xl">{children}</div>
        </main>
      </div>

      {/* Mobile bottom tab bar (< 768px) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-ink bg-paper md:hidden"
      >
        {[
          { href: "/today", label: "Today", icon: Sun },
          { href: "/roadmap", label: "Roadmap", icon: MapIcon },
          { href: "/learn", label: "Learn", icon: BookOpen },
          { href: "/opportunities", label: "Opps", icon: Radar },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] ${
                active ? "bg-paper-deep font-semibold text-vermilion" : "text-ink-soft"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] text-ink-soft"
        >
          {moreOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          <span>More</span>
        </button>
      </nav>

      {/* Mobile "More" Drawer */}
      {moreOpen && (
        <div
          ref={mobileDrawerRef}
          role="dialog"
          aria-modal="true"
          aria-label="All CareerOS modules"
          className="no-print fixed inset-x-0 bottom-14 z-30 max-h-[75vh] overflow-y-auto border-t-2 border-ink bg-paper p-4 md:hidden"
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-xs uppercase text-ink-soft">All 8 Modules &amp; Tools</span>
            <button
              type="button"
              onClick={() => setMoreOpen(false)}
              aria-label="Close all modules drawer"
              className="p-1 text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {NAV_MODULES.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMoreOpen(false)}
                className="flex min-h-[44px] items-center justify-between border border-stone/50 bg-paper-deep px-3 py-2 text-sm"
              >
                <span className="font-semibold text-ink">{item.label}</span>
                <span className="text-xs text-ink-soft">{item.subtitle}</span>
              </Link>
            ))}
            <div className="mt-1 flex gap-2">
              <Link
                href="/settings"
                onClick={() => setMoreOpen(false)}
                className="flex min-h-[44px] flex-1 items-center justify-center border border-ink text-xs font-semibold"
              >
                Privacy &amp; Export
              </Link>
              <Link
                href="/about"
                onClick={() => setMoreOpen(false)}
                className="flex min-h-[44px] flex-1 items-center justify-center border border-ink text-xs font-semibold"
              >
                About Scoring
              </Link>
            </div>
          </div>
        </div>
      )}

      <NavigatorDock />
    </div>
  );
}
