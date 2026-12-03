"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { buildContextPack } from "@/lib/context/buildContextPack";
import { useCareerOSState } from "@/lib/hooks/useAppState";
import { callAiTask, type AiClientResponse } from "@/lib/ai/client";
import type { AiTaskId } from "@/lib/ai/schemas";
import { useToast } from "@/components/ui/FieldAtlas";

/**
 * Shared hook eliminating duplicated buildContextPack({...}) boilerplate across modules.
 */
export function useContextPack(currentScreen: string) {
  const state = useCareerOSState();

  return useMemo(
    () =>
      buildContextPack({
        currentScreen,
        profile: state.profile,
        goals: state.goals,
        skillStates: state.skillStates,
        proofs: state.proofs,
        milestones: state.milestones,
        projects: state.projects,
        opportunities: state.opportunities,
        applications: state.applications,
        events: state.events,
      }),
    [
      currentScreen,
      state.profile,
      state.goals,
      state.skillStates,
      state.proofs,
      state.milestones,
      state.projects,
      state.opportunities,
      state.applications,
      state.events,
    ]
  );
}

/**
 * Shared cancellable AI caller that notifies the student via toast if they navigate away
 * or while waiting, without leaking state updates after unmount.
 */
export function useCancellableAi(currentScreen: string) {
  const contextPack = useContextPack(currentScreen);
  const { pushToast } = useToast();
  const mountedRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const run = useCallback(
    async <T,>(
      taskId: AiTaskId,
      input: unknown,
      onBackgroundSuccess?: (data: T) => void
    ): Promise<AiClientResponse<T>> => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      const res = await callAiTask<T>(taskId, input, contextPack, ctrl.signal);
      if (!mountedRef.current && res.ok) {
        onBackgroundSuccess?.(res.data);
        pushToast({
          tone: "info",
          title: `AI task "${taskId.replace(/_/g, " ")}" finished`,
          detail: "Completed after you left the previous view.",
        });
      }
      return res;
    },
    [contextPack, pushToast]
  );

  const cancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  return { run, cancel, contextPack };
}
