"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import type { SkillLevel } from "@/lib/types/domain";

/* -------------------------------------------------------------------------- */
/* Toast Notification Context                                                 */
/* -------------------------------------------------------------------------- */

export interface ToastMessage {
  id: string;
  tone: "success" | "error" | "info";
  title: string;
  detail?: string;
}

interface ToastContextValue {
  pushToast: (toast: Omit<ToastMessage, "id">) => void;
}

const ToastContext = createContext<ToastContextValue>({ pushToast: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((toast: Omit<ToastMessage, "id">) => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div
        aria-live="polite"
        className="no-print fixed bottom-20 right-4 z-50 flex max-w-sm flex-col gap-2 md:bottom-5"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className="flex items-start gap-2.5 border border-ink bg-paper p-3 shadow-hard-sm"
          >
            {t.tone === "success" && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-moss" />}
            {t.tone === "error" && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-vermilion" />}
            {t.tone === "info" && <Info className="mt-0.5 h-4 w-4 shrink-0 text-lake" />}
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-semibold text-ink">{t.title}</p>
              {t.detail && <p className="mt-0.5 text-xs text-ink-soft">{t.detail}</p>}
            </div>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              aria-label="Dismiss notification"
              className="p-0.5 text-ink-soft hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/* -------------------------------------------------------------------------- */
/* Procedural Topographic Contour Background (SVG only)                       */
/* -------------------------------------------------------------------------- */

export function TopoBackground({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full opacity-[0.08] ${className}`}
      viewBox="0 0 1200 600"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
    >
      <path
        d="M-60 120 C 180 60, 320 200, 560 140 C 800 80, 960 200, 1260 110"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M-40 210 C 200 130, 380 280, 620 200 C 860 120, 1020 260, 1260 190"
        stroke="currentColor"
        strokeWidth="1"
      />
      <path
        d="M-80 320 C 160 250, 360 390, 600 310 C 840 230, 1000 360, 1280 290"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M-40 430 C 210 350, 410 490, 660 410 C 900 330, 1040 460, 1240 400"
        stroke="currentColor"
        strokeWidth="1"
      />
      <path
        d="M180 540 C 340 470, 520 560, 740 490 C 940 430, 1080 540, 1240 495"
        stroke="currentColor"
        strokeWidth="1"
      />
      <ellipse cx="890" cy="240" rx="135" ry="68" stroke="currentColor" strokeWidth="0.9" strokeDasharray="4 4" />
      <ellipse cx="890" cy="240" rx="80" ry="38" stroke="currentColor" strokeWidth="0.9" />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Field Atlas Panels, Buttons, Stamps & Elevation Bars                       */
/* -------------------------------------------------------------------------- */

export function FieldPanel({
  children,
  className = "",
  deep = false,
}: {
  children: React.ReactNode;
  className?: string;
  deep?: boolean;
}) {
  return (
    <div
      className={`border border-ink ${deep ? "bg-paper-deep" : "bg-paper"} ${className}`}
    >
      {children}
    </div>
  );
}

export function PrimaryButton({
  children,
  className = "",
  type = "button",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 border border-ink bg-vermilion px-4 py-2 text-sm font-semibold text-paper shadow-hard transition-transform duration-150 ease-out hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  className = "",
  type = "button",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 border border-ink bg-paper px-4 py-2 text-sm font-semibold text-ink transition-colors duration-150 hover:bg-paper-deep disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

const LEVEL_LABELS: Record<SkillLevel, string> = {
  0: "L0 CLAIMED",
  1: "L1 LEARNED",
  2: "L2 PRACTISED",
  3: "L3 APPLIED",
  4: "L4 DEMONSTRATED",
};

export function ProofStamp({
  level,
  animate = false,
}: {
  level: SkillLevel;
  animate?: boolean;
}) {
  const tone =
    level >= 3
      ? "border-moss text-moss bg-paper"
      : level === 2
        ? "border-lake text-lake bg-paper"
        : level === 1
          ? "border-ochre text-ochre-text bg-paper"
          : "border-stone text-ink-soft bg-paper-deep";

  return (
    <span
      className={`inline-flex items-center border-2 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider -rotate-2 ${tone} ${
        animate ? "proof-stamp-animate" : ""
      }`}
    >
      {LEVEL_LABELS[level]}
    </span>
  );
}

export function ElevationBar({
  label,
  currentLevel,
  requiredLevel,
  category,
  hoursRemaining,
  claimedOnly,
}: {
  label: string;
  currentLevel: SkillLevel;
  requiredLevel: number;
  category: string;
  hoursRemaining?: number;
  claimedOnly?: boolean;
}) {
  const segments = [1, 2, 3, 4];
  return (
    <div className="border-b border-stone/40 py-3 last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-ink-soft">
            {category}
          </span>
          <span className="font-semibold text-ink">{label}</span>
          {claimedOnly && (
            <span className="border border-ochre px-1.5 py-0.5 font-mono text-[10px] uppercase text-ochre-text">
              Claimed only (0 pts)
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <ProofStamp level={currentLevel} />
          <span className="font-mono text-xs text-ink-soft">
            Target L{requiredLevel}
            {typeof hoursRemaining === "number" && hoursRemaining > 0
              ? ` · ~${hoursRemaining}h`
              : ""}
          </span>
        </div>
      </div>

      {/* Topographic elevation step-profile */}
      <div className="mt-2 grid grid-cols-4 gap-1.5" aria-label={`Level ${currentLevel} of ${requiredLevel}`}>
        {segments.map((step) => {
          const filled = currentLevel >= step;
          const isTarget = step <= requiredLevel;
          return (
            <div
              key={step}
              className={`h-2.5 border ${
                filled
                  ? "border-moss bg-moss"
                  : isTarget
                    ? "border-ink/40 bg-paper-deep"
                    : "border-stone/30 bg-transparent"
              }`}
              title={`L${step}${isTarget ? " (required)" : " (optional)"}`}
            />
          );
        })}
      </div>
    </div>
  );
}

export function MonoLabel({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-soft ${className}`}
    >
      {children}
    </span>
  );
}

export function PageSkeleton({ title = "Loading field record..." }: { title?: string }) {
  return (
    <div className="space-y-4 py-4" aria-busy="true" aria-label={title}>
      <div className="h-8 w-64 animate-pulse bg-paper-deep" />
      <div className="h-4 w-96 max-w-full animate-pulse bg-paper-deep" />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-44 animate-pulse border border-stone/40 bg-paper-deep" />
        <div className="h-44 animate-pulse border border-stone/40 bg-paper-deep" />
      </div>
    </div>
  );
}

export function ErrorBanner({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div role="alert" className="border border-vermilion bg-paper-deep p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-vermilion" />
          <div>
            <p className="font-semibold text-ink">{title}</p>
            <p className="mt-0.5 text-sm text-ink-soft">{message}</p>
          </div>
        </div>
        {onRetry && (
          <SecondaryButton onClick={onRetry} className="min-h-[38px] px-3 py-1.5 text-xs">
            Retry
          </SecondaryButton>
        )}
      </div>
    </div>
  );
}
