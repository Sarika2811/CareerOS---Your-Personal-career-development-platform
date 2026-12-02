import { NextResponse } from "next/server";
import { getAiConfig } from "@/lib/ai/config";

export const runtime = "nodejs";

export async function GET() {
  const ai = getAiConfig();
  return NextResponse.json({
    ok: true,
    aiConfigured: Boolean(ai.apiKey),
    githubTokenPresent: Boolean(process.env.GITHUB_TOKEN?.trim()),
    adzunaConfigured: Boolean(
      process.env.ADZUNA_APP_ID?.trim() && process.env.ADZUNA_APP_KEY?.trim()
    ),
    version: "1.0.0",
  });
}
