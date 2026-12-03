"use client";

import React, { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { Bot, Check, Send, Sparkles, X, ChevronDown } from "lucide-react";
import { useCareerOSState, useHealthStatus, useOnlineStatus } from "@/lib/hooks/useAppState";
import { useContextPack } from "@/lib/hooks/useContextPack";
import { filterValidBecauseIds } from "@/lib/ai/client";
import {
  addProof,
  addSingleMilestone,
  replaceRoadmap,
  saveApplication,
  saveChatThread,
  saveOpportunity,
} from "@/lib/db/repositories/careerosRepo";
import { generateRoadmap } from "@/lib/engines/scheduler";
import { getBlueprint, getSkillName } from "@/lib/data/catalog";
import type { AgentActionProposal, ChatMessage } from "@/lib/types/domain";
import { MonoLabel, PrimaryButton, SecondaryButton, useToast } from "@/components/ui/FieldAtlas";

const SLASH_COMMANDS = [
  { cmd: "/why", desc: "Explain current Next Move" },
  { cmd: "/replan", desc: "Check roadmap pace" },
  { cmd: "/pivot", desc: "Compare role pivot transfer" },
  { cmd: "/interview", desc: "Jump to Defend Your Proof" },
  { cmd: "/review-week", desc: "Summarize this week's proofs" },
];

export function NavigatorPanel({
  fullPage = false,
  onClose,
}: {
  fullPage?: boolean;
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const state = useCareerOSState();
  const health = useHealthStatus();
  const online = useOnlineStatus();
  const contextPack = useContextPack(pathname);
  const { pushToast } = useToast();

  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [abortCtrl, setAbortCtrl] = useState<AbortController | null>(null);

  const thread = state.chatThreads[0];
  const messages: ChatMessage[] = useMemo(() => thread?.messages ?? [], [thread]);

  const validIds = useMemo(() => {
    const ids = new Set<string>();
    state.proofs.forEach((p) => ids.add(p.id));
    state.milestones.forEach((m) => ids.add(m.id));
    state.projects.forEach((p) => ids.add(p.id));
    state.opportunities.forEach((o) => ids.add(o.id));
    state.applications.forEach((a) => ids.add(a.id));
    Object.keys(state.skillStates).forEach((s) => ids.add(s));
    state.activeBlueprint?.skills.forEach((s) => ids.add(s.skillId));
    return ids;
  }, [state]);

  const persistMessages = async (nextMessages: ChatMessage[]) => {
    await saveChatThread({
      id: thread?.id || "thread-primary",
      title: "CareerOS Navigator",
      messages: nextMessages.slice(-30),
      createdAt: thread?.createdAt || new Date().toISOString(),
      isSample: state.profile?.isSample,
    });
  };

  const applyAction = async (msgId: string, action: AgentActionProposal) => {
    try {
      if (action.type === "add_milestone") {
        const skillIds = Array.isArray(action.payload.skillIds)
          ? (action.payload.skillIds as string[])
          : state.activeBlueprint
            ? [state.activeBlueprint.skills[0].skillId]
            : ["git"];
        const estHours = Number(action.payload.estHours || 6);
        const legId = state.roadmapLegs[0]?.id || "leg-manual";
        await addSingleMilestone({
          id: `ms-agent-${Date.now()}`,
          legId,
          title: String(action.payload.title || action.title),
          description: action.rationale,
          skillIds,
          requiredProofType: "checkpoint",
          acceptanceCriteria: String(
            action.payload.acceptanceCriteria || "Log proof or pass checkpoint (70%+)."
          ),
          estHours,
          dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
          status: "in_progress",
        });
      } else if (action.type === "draft_proof") {
        await addProof({
          id: `proof-draft-${Date.now()}`,
          type: "lesson",
          title: String(action.payload.title || action.title),
          description: action.rationale,
          skillIds: Array.isArray(action.payload.skillIds)
            ? (action.payload.skillIds as string[])
            : ["git"],
          evidenceLinks: [],
          artifactText: String(
            action.payload.artifactText ||
              "Drafted learning proof from Navigator action card — expand with 20+ words of your own reflection."
          ),
          verification: "self",
          sourceModule: "agent",
          createdAt: new Date().toISOString(),
        });
      } else if (action.type === "add_opportunity") {
        await saveOpportunity({
          id: `opp-agent-${Date.now()}`,
          source: "user",
          title: String(action.payload.title || action.title),
          organizer: String(action.payload.organizer || "Self-tracked"),
          category: "hackathon",
          url: String(action.payload.url || "https://devfolio.co/hackathons"),
          typicalWindow: "Check official page",
          eligibility: "Verify on official page",
          skillIds: Array.isArray(action.payload.skillIds)
            ? (action.payload.skillIds as string[])
            : ["git"],
          estHours: Number(action.payload.estHours || 12),
          cost: "free",
          status: "watchlist",
        });
      } else if (action.type === "create_application") {
        await saveApplication({
          id: `app-agent-${Date.now()}`,
          company: String(action.payload.company || "Target Company"),
          roleTitle: String(action.payload.roleTitle || action.title),
          stage: "Saved",
          updatedAt: new Date().toISOString(),
          jdText: String(action.payload.jdText || action.rationale),
          stageHistory: [{ stage: "Saved", ts: new Date().toISOString(), note: "Added via Navigator" }],
        });
      } else if (action.type === "replan" && state.activeBlueprint && state.profile) {
        const gen = generateRoadmap(
          state.activeBlueprint,
          state.skillStates,
          {
            hoursPerWeek: state.profile.constraints.hoursPerWeek,
            targetDate: state.profile.constraints.targetDate,
          }
        );
        await replaceRoadmap(gen.legs, gen.milestones);
      }

      const updated = messages.map((m) =>
        m.id === msgId
          ? {
              ...m,
              actions: m.actions?.map((a) =>
                a.id === action.id ? { ...a, applied: true } : a
              ),
            }
          : m
      );
      await persistMessages(updated);
      pushToast({
        tone: "success",
        title: "Action applied to ledger",
        detail: action.title,
      });
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Could not apply action",
        detail: err instanceof Error ? err.message : "Storage error",
      });
    }
  };

  const buildDeterministicReply = (text: string): ChatMessage => {
    const trimmed = text.trim();
    const nm = state.nextMove.top;
    if (trimmed === "/why" || trimmed.toLowerCase().includes("should i do")) {
      if (!nm) {
        return {
          id: `m-${Date.now()}-a`,
          role: "assistant",
          content:
            "You have not set a career goal yet. Start in **Discover** or click **Try with a sample student** so I can compute your Next Move.",
          because: [],
          ts: new Date().toISOString(),
        };
      }
      return {
        id: `m-${Date.now()}-a`,
        role: "assistant",
        content: `**Deterministic Next Move:** ${nm.title}\n\nPriority score **${nm.priority}** (weight ${nm.factors.skillWeight}, urgency ${nm.factors.urgency}x, effort ${nm.effortHours}h). ${nm.summary}`,
        because: filterValidBecauseIds(nm.becauseIds, validIds),
        actions: [
          {
            id: `act-${Date.now()}`,
            type: "add_milestone",
            title: `Focus sprint: ${nm.title}`,
            rationale: `Locks ${nm.title} as an active milestone on your roadmap.`,
            because: filterValidBecauseIds(nm.becauseIds, validIds),
            payload: { title: nm.title, skillIds: nm.becauseIds.filter((x) => state.skillStates[x] || x.includes("-")), estHours: Math.min(8, nm.effortHours) },
          },
        ],
        ts: new Date().toISOString(),
      };
    }

    if (trimmed === "/review-week") {
      return {
        id: `m-${Date.now()}-a`,
        role: "assistant",
        content: `You currently have **${state.proofs.length} proof(s)** recorded and **${state.coverage?.percentage ?? 0}% Proof Coverage** for ${state.activeBlueprint?.name ?? "your target role"}. Visit the full AI Career Agent page to log this week's blockers and rebalance.`,
        because: state.proofs.slice(0, 3).map((p) => p.id),
        ts: new Date().toISOString(),
      };
    }

    if (trimmed === "/replan") {
      const doneCount = state.milestones.filter((m) => m.status === "done").length;
      const openHours = state.milestones
        .filter((m) => m.status !== "done")
        .reduce((acc, m) => acc + m.estHours, 0);
      const weeklyHours = state.profile?.constraints.hoursPerWeek ?? 8;
      const estWeeks = Math.ceil(openHours / Math.max(1, weeklyHours));
      return {
        id: `m-${Date.now()}-a`,
        role: "assistant",
        content: `You have **${doneCount}/${state.milestones.length}** milestones completed and **${openHours}h** remaining across active work. At **${weeklyHours}h/week**, you need roughly **${estWeeks} week(s)**. Open **Roadmap** to toggle Reality Check and rebalance into smaller sessions.`,
        because: state.milestones.filter((m) => m.status !== "done").slice(0, 3).map((m) => m.id),
        actions: nm
          ? [
              {
                id: `act-${Date.now()}-replan`,
                type: "replan",
                title: "Rebalance roadmap to current hours/week",
                rationale: `Recalculates open milestones around ${weeklyHours}h/week.`,
                because: filterValidBecauseIds(nm.becauseIds, validIds),
                payload: {},
              },
            ]
          : undefined,
        ts: new Date().toISOString(),
      };
    }

    if (trimmed === "/pivot") {
      const backupBp = state.backupGoal ? getBlueprint(state.backupGoal.roleId) : undefined;
      return {
        id: `m-${Date.now()}-a`,
        role: "assistant",
        content: backupBp
          ? `Your backup goal is **${backupBp.name}**. Open **Discover → Direction Report** to see exact Pivot Cost transfer percentages without losing your existing proofs.`
          : "Open **Discover → Direction Report** to inspect Pivot Cost and see how much existing proof transfers to any other role.",
        because: state.proofs.slice(0, 2).map((p) => p.id),
        ts: new Date().toISOString(),
      };
    }

    return {
      id: `m-${Date.now()}-a`,
      role: "assistant",
      content: nm
        ? `AI chat is currently offline or missing \`GEMINI_API_KEY\`, so here is your deterministic guidance from the Proof Ledger: **${nm.title}** (${nm.effortHours}h est., priority ${nm.priority}).`
        : "AI chat is currently unavailable without `GEMINI_API_KEY`, and your ledger has no active goal yet. Complete Intake in **Discover** to generate a deterministic plan.",
      because: nm ? filterValidBecauseIds(nm.becauseIds, validIds) : [],
      ts: new Date().toISOString(),
    };
  };

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || sending) return;
    if (text.length > 2000) {
      pushToast({ tone: "error", title: "Message too long", detail: "Keep chat messages under 2,000 characters." });
      return;
    }

    if (text === "/interview") {
      router.push("/jobs?tab=interview");
      return;
    }

    const userMsg: ChatMessage = {
      id: `m-${Date.now()}-u`,
      role: "user",
      content: text,
      ts: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    await persistMessages(nextHistory);
    if (!overrideText) setInput("");

    // Explicit deterministic slash commands answer from live ledger math; free-form queries go to Gemini AI.
    const isDeterministicSlash = ["/why", "/replan", "/pivot", "/review-week"].includes(text);
    if (isDeterministicSlash || !online || (health && !health.aiConfigured)) {
      const fallback = buildDeterministicReply(text);
      await persistMessages([...nextHistory, fallback]);
      return;
    }

    setSending(true);
    const ctrl = new AbortController();
    setAbortCtrl(ctrl);

    let parsedResult: {
      ok: boolean;
      data?: { reply: string; because: string[]; actions: AgentActionProposal[] };
      error?: { message: string };
    } = { ok: false, error: { message: "Stream interrupted" } };

    try {
      const response = await fetch("/api/ai/agent_chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({
          input: {
            message: text,
            history: nextHistory.slice(-10).map((m) => ({ role: m.role, content: m.content })),
            nextMove: state.nextMove.top as unknown as Record<string, unknown> | null,
          },
          contextPack,
        }),
        signal: ctrl.signal,
      });

      const contentType = response.headers.get("content-type") || "";
      if (response.ok && contentType.includes("text/event-stream") && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
        }
        const dataLine = buffer
          .split("\n")
          .find((l) => l.startsWith("data: "));
        if (dataLine) {
          const json = JSON.parse(dataLine.slice(6));
          if (json?.ok) parsedResult = { ok: true, data: json.data };
        }
      } else {
        const json = await response.json().catch(() => null);
        if (response.ok && json?.ok) {
          parsedResult = { ok: true, data: json.data };
        } else {
          parsedResult = {
            ok: false,
            error: { message: json?.message || `Request failed (${response.status})` },
          };
        }
      }
    } catch (err) {
      parsedResult = {
        ok: false,
        error: {
          message:
            err instanceof DOMException && err.name === "AbortError"
              ? "Request cancelled by user."
              : err instanceof Error
                ? err.message
                : "Network error.",
        },
      };
    }

    setSending(false);
    setAbortCtrl(null);

    if (!parsedResult.ok || !parsedResult.data) {
      const fallback = buildDeterministicReply(text);
      fallback.content = `_${parsedResult.error?.message || "AI unavailable"}_\n\n${fallback.content}`;
      await persistMessages([...nextHistory, fallback]);
      return;
    }

    const validBecause = filterValidBecauseIds(parsedResult.data.because, validIds);
    const assistantMsg: ChatMessage = {
      id: `m-${Date.now()}-a`,
      role: "assistant",
      content: parsedResult.data.reply,
      because: validBecause,
      actions: (parsedResult.data.actions ?? []).map((a) => ({
        ...a,
        because: filterValidBecauseIds(a.because, validIds),
      })),
      ts: new Date().toISOString(),
    };

    await persistMessages([...nextHistory, assistantMsg]);
  };

  return (
    <div className={`flex flex-col ${fullPage ? "h-[calc(100vh-12rem)] min-h-[480px]" : "h-full"}`}>
      <div className="flex items-center justify-between border-b border-ink bg-paper-deep px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-vermilion" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-ink">AI Career Navigator</p>
            <p className="font-mono text-[10px] text-ink-soft">
              Aware of: {pathname} · {state.proofs.length} proofs
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Navigator"
            className="p-1.5 text-ink-soft hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Quick slash command bar */}
      <div className="flex flex-wrap gap-1.5 border-b border-stone/40 bg-paper px-3 py-2">
        {SLASH_COMMANDS.map((sc) => (
          <button
            key={sc.cmd}
            type="button"
            onClick={() => sendMessage(sc.cmd)}
            title={sc.desc}
            className="border border-stone/60 bg-paper-deep px-2 py-0.5 font-mono text-[11px] text-ink hover:border-ink"
          >
            {sc.cmd}
          </button>
        ))}
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
        {messages.length === 0 && (
          <div className="border border-dashed border-stone bg-paper-deep/60 p-3 text-xs text-ink-soft">
            <p className="font-semibold text-ink">Ask anything connected to your Proof Ledger:</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li>&ldquo;What should I do this week?&rdquo;</li>
              <li>&ldquo;Why is my Proof Coverage at {state.coverage?.percentage ?? 0}%?&rdquo;</li>
              <li>&ldquo;Which project closes my biggest gap?&rdquo;</li>
            </ul>
          </div>
        )}

        {messages.map((m) => (
          <div
            key={m.id}
            className={`border p-3 text-sm ${
              m.role === "user"
                ? "ml-6 border-ink bg-paper-deep"
                : "mr-3 border-ink bg-paper"
            }`}
          >
            <MonoLabel className="mb-1 block">
              {m.role === "user" ? "Student" : "Navigator"}
            </MonoLabel>
            <div className="prose prose-sm max-w-none text-ink">
              <ReactMarkdown>{m.content}</ReactMarkdown>
            </div>

            {m.because && m.because.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                <span className="font-mono text-[10px] uppercase text-ink-soft">Cited:</span>
                {m.because.map((id) => (
                  <span
                    key={id}
                    className="border border-lake/60 bg-paper-deep px-1.5 py-0.5 font-mono text-[10px] text-lake"
                  >
                    {getSkillName(id)}
                  </span>
                ))}
              </div>
            )}

            {m.actions && m.actions.length > 0 && (
              <div className="mt-2.5 space-y-2 border-t border-stone/40 pt-2">
                {m.actions.map((act) => (
                  <div key={act.id} className="border border-ink bg-paper-deep p-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <MonoLabel className="text-vermilion">{act.type.replace("_", " ")}</MonoLabel>
                        <p className="font-semibold text-ink">{act.title}</p>
                        <p className="mt-0.5 text-ink-soft">{act.rationale}</p>
                      </div>
                      {act.applied ? (
                        <span className="inline-flex items-center gap-1 border border-moss px-2 py-1 font-mono text-[10px] uppercase text-moss">
                          <Check className="h-3 w-3" /> Applied
                        </span>
                      ) : (
                        <PrimaryButton
                          onClick={() => applyAction(m.id, act)}
                          className="min-h-[34px] shrink-0 px-2.5 py-1 text-xs"
                        >
                          Apply
                        </PrimaryButton>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}

        {sending && (
          <div className="border border-ink bg-paper-deep p-3 text-xs text-ink-soft">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 animate-pulse text-vermilion" />
                Consulting your Context Pack...
              </span>
              <SecondaryButton
                onClick={() => abortCtrl?.abort()}
                className="min-h-[30px] px-2 py-0.5 text-[11px]"
              >
                Cancel
              </SecondaryButton>
            </div>
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="border-t border-ink bg-paper p-2.5"
      >
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Navigator or type /why..."
            aria-label="Message CareerOS Navigator"
            maxLength={2000}
            className="min-h-[44px] flex-1 border border-ink bg-paper px-3 text-sm text-ink placeholder:text-stone"
          />
          <PrimaryButton
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send message"
            className="px-3"
          >
            <Send className="h-4 w-4" />
          </PrimaryButton>
        </div>
      </form>
    </div>
  );
}

export function NavigatorDock() {
  const pathname = usePathname();
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  useEffect(() => {
    const handler = () => setMobileSheetOpen(true);
    window.addEventListener("careeros:open-agent", handler);
    return () => window.removeEventListener("careeros:open-agent", handler);
  }, []);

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

      {/* Mobile bottom sheet drawer (triggered from top bar Agent button to avoid covering content) */}
      <div className="no-print md:hidden">
        {mobileSheetOpen && (
          <div className="fixed inset-x-0 bottom-14 top-14 z-40 flex flex-col border-t-2 border-ink bg-paper">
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
