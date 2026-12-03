import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/ai/rateLimit";
import { AiTaskIdSchema, INPUT_LIMITS } from "@/lib/ai/schemas";
import { AI_TASKS } from "@/lib/ai/tasks";
import { invokeGeminiForTask } from "@/lib/ai/pipeline";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(
  request: Request,
  context: { params: Promise<{ task: string }> }
) {
  const { task: rawTask } = await context.params;
  const parsedTaskId = AiTaskIdSchema.safeParse(rawTask);
  if (!parsedTaskId.success) {
    return NextResponse.json(
      { ok: false, code: "NOT_FOUND", message: "Unknown AI task." },
      { status: 404 }
    );
  }

  const ip = getClientIp(request);
  const rate = checkRateLimit(`ai:${ip}`, 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        message: `Rate limit reached (20 AI requests/min). Retry in ${rate.retryAfterSeconds}s.`,
        retryAfterSeconds: rate.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  let body: { input?: unknown; contextPack?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, code: "VALIDATION", message: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const contextBytes = Buffer.byteLength(JSON.stringify(body.contextPack ?? {}), "utf8");
  if (contextBytes > INPUT_LIMITS.contextPackBytes) {
    return NextResponse.json(
      {
        ok: false,
        code: "VALIDATION",
        message: "Context Pack exceeds 24 KB limit.",
      },
      { status: 400 }
    );
  }

  const taskSpec = AI_TASKS[parsedTaskId.data];
  const parsedInput = taskSpec.inputSchema.safeParse(body.input);
  if (!parsedInput.success) {
    return NextResponse.json(
      {
        ok: false,
        code: "VALIDATION",
        message: parsedInput.error.issues[0]?.message || "Invalid input parameters.",
      },
      { status: 400 }
    );
  }

  const result = await invokeGeminiForTask(
    parsedTaskId.data,
    parsedInput.data,
    body.contextPack ?? {}
  );

  if (!result.ok) {
    const status =
      result.code === "AI_UNAVAILABLE" ? 503 : result.code === "AI_BAD_OUTPUT" ? 502 : 500;
    return NextResponse.json(
      { ok: false, code: result.code, message: result.message },
      { status }
    );
  }

  // Note: For agent_chat we return JSON (reply + because + actions) cleanly,
  // or SSE stream when Accept: text/event-stream is explicitly requested.
  if (parsedTaskId.data === "agent_chat" && request.headers.get("accept")?.includes("text/event-stream")) {
    const payload = JSON.stringify({ ok: true, data: result.data, modelUsed: result.modelUsed });
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
        controller.close();
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
      },
    });
  }

  return NextResponse.json({
    ok: true,
    data: result.data,
    modelUsed: result.modelUsed,
  });
}
