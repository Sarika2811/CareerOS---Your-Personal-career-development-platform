"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Bot, ChevronDown } from "lucide-react";
import { useDialogFocusTrap } from "@/lib/hooks/useDialogFocusTrap";
import { NavigatorPanel } from "./NavigatorPanel";

export { NavigatorPanel } from "./NavigatorPanel";

export function NavigatorDock() {
  const pathname = usePathname();
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const mobileSheetRef = useRef<HTMLDivElement>(null);

  const closeAll = useCallback(() => {
    setDesktopOpen(false);
    setMobileSheetOpen(false);
  }, []);

  useEffect(() => {
    const handler = () => setMobileSheetOpen(true);
    window.addEventListener("careeros:open-agent", handler);
    return () => window.removeEventListener("careeros:open-agent", handler);
  }, []);

  // Desktop aside Escape handler; mobile bottom sheet uses full focus trap + Escape
  useEffect(() => {
    if (!desktopOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDesktopOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [desktopOpen]);

  useDialogFocusTrap(mobileSheetOpen, closeAll, mobileSheetRef);

  // On /agent itself, the full-page Navigator is already rendered
  if (pathname === "/agent") return null;

  return (
    <>
      {/* Desktop side dock toggle + panel */}
      <div className="no-print hidden md:block">
        {!desktopOpen ? (
          <button
            type="button"
            onClick={() => setDesktopOpen(true)}
            aria-label="Open AI Career Navigator dock"
            className="fixed bottom-5 right-5 z-40 inline-flex min-h-[44px] items-center gap-2 border border-ink bg-vermilion px-4 py-2.5 text-sm font-semibold text-paper shadow-hard hover:-translate-x-0.5 hover:-translate-y-0.5"
          >
            <Bot className="h-4 w-4" />
            Navigator
          </button>
        ) : (
          <aside
            aria-label="AI Career Navigator Dock"
            className="fixed bottom-0 right-0 top-14 z-40 w-[360px] border-l border-ink bg-paper"
          >
            <NavigatorPanel onClose={() => setDesktopOpen(false)} />
          </aside>
        )}
      </div>

      {/* Mobile bottom sheet drawer */}
      <div className="no-print md:hidden">
        {mobileSheetOpen && (
          <div
            ref={mobileSheetRef}
            role="dialog"
            aria-modal="true"
            aria-label="AI Career Navigator sheet"
            className="fixed inset-x-0 bottom-14 top-14 z-40 flex flex-col border-t-2 border-ink bg-paper"
          >
            <div className="flex items-center justify-between border-b border-stone/40 bg-paper-deep px-3 py-1.5">
              <span className="font-mono text-[11px] uppercase text-ink-soft">Navigator Sheet</span>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-ink"
              >
                Collapse <ChevronDown className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">
              <NavigatorPanel onClose={() => setMobileSheetOpen(false)} />
            </div>
          </div>
        )}
      </div>
    </>
  );
}
