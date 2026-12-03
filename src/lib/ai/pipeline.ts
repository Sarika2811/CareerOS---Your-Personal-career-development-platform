import { GoogleGenAI } from "@google/genai";
import { CURATED_OPPORTUNITIES, RESOURCES } from "@/lib/data/catalog";
import { getAiConfig } from "@/lib/ai/config";
import type { TypedErrorCode } from "@/lib/ai/schemas";
import { AI_TASKS } from "@/lib/ai/tasks";
import type { AiTaskId } from "@/lib/ai/schemas";

const ALLOWED_CURATED_URLS = new Set<string>([
  ...RESOURCES.map((r) => r.url),
  ...CURATED_OPPORTUNITIES.map((o) => o.url),
]);

export function stripMarkdownCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
  }
  return trimmed;
}

/**
 * Strips any hallucinated external URLs from AI text/JSON unless they belong to curated datasets
 * or were explicitly supplied by the student in the request.
 */
export function sanitizeAiUrls<T>(value: T, allowedInputUrls: Set<string>): T {
  const urlPattern = /https?:\/\/[^\s"'<>)]+/gi;
  const cleanStr = (str: string) =>
    str.replace(urlPattern, (match) => {
      const normalized = match.replace(/[.,;!?]+$/, "");
      if (ALLOWED_CURATED_URLS.has(normalized) || allowedInputUrls.has(normalized)) {
        return match;
      }
      return "[unverified-url-removed]";
    });

  if (typeof value === "string") {
    return cleanStr(value) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeAiUrls(item, allowedInputUrls)) as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = sanitizeAiUrls(v, allowedInputUrls);
    }
    return out as T;
  }
  return value;
}

export function extractInputUrls(input: unknown): Set<string> {
  const urls = new Set<string>();
  const str = JSON.stringify(input ?? {});
  const matches = str.match(/https?:\/\/[^\s"'<>)]+/gi) ?? [];
  for (const m of matches) urls.add(m);
  return urls;
}

export async function parseAndRepairTaskOutput(
  taskId: AiTaskId,
  rawText: string,
  allowedInputUrls: Set<string>,
  repairFn?: (badRaw: string, validationErrors: string) => Promise<string>
): Promise<{ ok: true; data: unknown } | { ok: false; code: TypedErrorCode; message: string }> {
  const task = AI_TASKS[taskId];

  const tryParse = (text: string) => {
    try {
      const cleaned = stripMarkdownCodeFences(text);
      const parsedJson = JSON.parse(cleaned);
      const validated = task.outputSchema.safeParse(parsedJson);
      if (validated.success) {
        return { ok: true as const, data: sanitizeAiUrls(validated.data, allowedInputUrls) };
      }
      return {
        ok: false as const,
        reason: validated.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      };
    } catch (err) {
      return {
        ok: false as const,
        reason: err instanceof Error ? err.message : "Invalid JSON",
      };
    }
  };

  const firstAttempt = tryParse(rawText);
  if (firstAttempt.ok) return firstAttempt;

  if (repairFn) {
    try {
      const repairedRaw = await repairFn(rawText, firstAttempt.reason);
      const secondAttempt = tryParse(repairedRaw);
      if (secondAttempt.ok) return secondAttempt;
    } catch {
      // Fall through to typed error
    }
  }

  return {
    ok: false,
    code: "AI_BAD_OUTPUT",
    message: `AI response did not match the expected structure (${firstAttempt.reason}).`,
  };
}

function isRetryableStatus(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /\b(429|503|RESOURCE_EXHAUSTED|UNAVAILABLE|fetch failed|ECONNRESET|ETIMEDOUT)\b/i.test(msg);
}

export async function invokeGeminiForTask(
  taskId: AiTaskId,
  validatedInput: unknown,
  contextPack: unknown
): Promise<{ ok: true; data: unknown; modelUsed: string } | { ok: false; code: TypedErrorCode; message: string }> {
  const config = getAiConfig();
  if (!config.apiKey) {
    return {
      ok: false,
      code: "AI_UNAVAILABLE",
      message: "GEMINI_API_KEY is not configured on the server. Deterministic features remain active.",
    };
  }

  const task = AI_TASKS[taskId];
  const contextJson = JSON.stringify(contextPack ?? {});
  const userPrompt = task.buildUserPrompt(validatedInput, contextJson);
  const ai = new GoogleGenAI({ apiKey: config.apiKey });

  const callModel = async (model: string, prompt: string) => {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction: task.systemPrompt,
        temperature: task.temperature,
        maxOutputTokens: task.maxOutputTokens,
        responseMimeType: "application/json",
      },
    });
    return response.text ?? "";
  };

  let rawText = "";
  let modelUsed = config.primaryModel;

  try {
    rawText = await callModel(config.primaryModel, userPrompt);
  } catch (firstErr) {
    if (isRetryableStatus(firstErr)) {
      await new Promise((r) => setTimeout(r, 1000));
      try {
        rawText = await callModel(config.primaryModel, userPrompt);
      } catch (secondErr) {
        if (isRetryableStatus(secondErr)) {
          await new Promise((r) => setTimeout(r, 1200));
        }
        try {
          modelUsed = config.fallbackModel;
          rawText = await callModel(config.fallbackModel, userPrompt);
        } catch (fallbackErr) {
          return {
            ok: false,
            code: "AI_UNAVAILABLE",
            message:
              fallbackErr instanceof Error
                ? `Gemini is temporarily busy (${fallbackErr.message}). Please retry shortly.`
                : "Gemini is temporarily unavailable.",
          };
        }
      }
    } else {
      return {
        ok: false,
        code: "UPSTREAM_FAILED",
        message: firstErr instanceof Error ? firstErr.message : "Gemini request failed.",
      };
    }
  }

  const allowedInputUrls = extractInputUrls(validatedInput);
  const parsed = await parseAndRepairTaskOutput(
    taskId,
    rawText,
    allowedInputUrls,
    async (badRaw, reason) => {
      const repairPrompt = `Your previous output failed JSON schema validation: ${reason}.\nFix ONLY the JSON structure to match the required schema and return valid JSON:\n${badRaw.slice(0, 3000)}`;
      return callModel(modelUsed, repairPrompt);
    }
  );

  if (!parsed.ok) return parsed;
  return { ok: true, data: parsed.data, modelUsed };
}
