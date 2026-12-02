import type { AiTaskId, TypedErrorCode } from "@/lib/ai/schemas";
import type { CompactContextPack } from "@/lib/context/buildContextPack";

export interface AiClientError {
  code: TypedErrorCode;
  message: string;
  retryAfterSeconds?: number;
}

export type AiClientResponse<T> =
  | { ok: true; data: T; modelUsed?: string }
  | { ok: false; error: AiClientError };

export async function callAiTask<T>(
  taskId: AiTaskId,
  input: unknown,
  contextPack: CompactContextPack,
  signal?: AbortSignal
): Promise<AiClientResponse<T>> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return {
      ok: false,
      error: {
        code: "OFFLINE",
        message: "You appear to be offline. Deterministic tracking and manual logs still work.",
      },
    };
  }

  try {
    const res = await fetch(`/api/ai/${taskId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ input, contextPack }),
      signal,
    });

    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) {
      return {
        ok: false,
        error: {
          code: (json?.code as TypedErrorCode) || (res.status === 429 ? "RATE_LIMITED" : "UPSTREAM_FAILED"),
          message: json?.message || `Request failed with status ${res.status}`,
          retryAfterSeconds: json?.retryAfterSeconds,
        },
      };
    }

    return { ok: true, data: json.data as T, modelUsed: json.modelUsed };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return {
        ok: false,
        error: { code: "UPSTREAM_FAILED", message: "Request cancelled by user." },
      };
    }
    return {
      ok: false,
      error: {
        code: "UPSTREAM_FAILED",
        message: err instanceof Error ? err.message : "Network request failed.",
      },
    };
  }
}

/**
 * Drops any ID from AI `because[]` arrays that does not actually exist in the student's local DB or taxonomy.
 */
export function filterValidBecauseIds(ids: string[] | undefined, validIds: Set<string>): string[] {
  if (!Array.isArray(ids)) return [];
  return Array.from(new Set(ids.filter((id) => validIds.has(id))));
}
