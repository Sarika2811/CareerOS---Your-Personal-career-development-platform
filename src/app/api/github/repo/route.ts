import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/ai/rateLimit";
import { GitHubRepoUrlRegex } from "@/lib/types/schemas";

export const runtime = "nodejs";
export const maxDuration = 20;

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`github:${ip}`, 15, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        message: `GitHub inspection rate limit reached. Retry in ${rate.retryAfterSeconds}s.`,
      },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  const { searchParams } = new URL(request.url);
  const rawUrl = (searchParams.get("url") || "").trim();
  const match = GitHubRepoUrlRegex.exec(rawUrl);

  if (!match) {
    return NextResponse.json(
      {
        ok: false,
        code: "VALIDATION",
        message: "Enter a valid public GitHub repository URL: https://github.com/owner/repo",
      },
      { status: 400 }
    );
  }

  // Rebuilt server-side from validated owner/repo captures (SSRF-safe)
  const owner = match[1];
  const repo = match[2].replace(/\.git$/, "");
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "CareerOS-Repo-Inspector",
  };
  if (process.env.GITHUB_TOKEN?.trim()) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN.trim()}`;
  }

  try {
    const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    const repoRes = await fetch(base, { headers, signal: AbortSignal.timeout(8000) });

    if (repoRes.status === 404) {
      return NextResponse.json(
        {
          ok: false,
          code: "NOT_FOUND",
          message: "Repository not found or is private. Make sure the repo is public.",
        },
        { status: 404 }
      );
    }
    if (repoRes.status === 403 || repoRes.status === 429) {
      return NextResponse.json(
        {
          ok: false,
          code: "RATE_LIMITED",
          message: "GitHub public API rate limit reached. Retry later or add GITHUB_TOKEN on the server.",
        },
        { status: 429, headers: { "Retry-After": "60" } }
      );
    }
    if (!repoRes.ok) {
      return NextResponse.json(
        { ok: false, code: "UPSTREAM_FAILED", message: `GitHub API error (${repoRes.status}).` },
        { status: 502 }
      );
    }

    const repoData = (await repoRes.json()) as Record<string, unknown>;

    const [langRes, contentsRes, readmeRes, commitsRes] = await Promise.all([
      fetch(`${base}/languages`, { headers, signal: AbortSignal.timeout(6000) }),
      fetch(`${base}/contents`, { headers, signal: AbortSignal.timeout(6000) }),
      fetch(`${base}/readme`, { headers, signal: AbortSignal.timeout(6000) }),
      fetch(`${base}/commits?per_page=30`, { headers, signal: AbortSignal.timeout(6000) }),
    ]);

    const languages = langRes.ok ? Object.keys((await langRes.json()) as Record<string, number>) : [];
    const rootFiles = contentsRes.ok
      ? ((await contentsRes.json()) as Array<{ name: string; type: string }>)
          .slice(0, 40)
          .map((f) => `${f.type === "dir" ? "[dir] " : ""}${f.name}`)
      : [];

    let readmeSnippet = "";
    if (readmeRes.ok) {
      const readmeJson = (await readmeRes.json()) as { content?: string; encoding?: string };
      if (readmeJson.content && readmeJson.encoding === "base64") {
        const decoded = Buffer.from(readmeJson.content, "base64").toString("utf8");
        readmeSnippet = decoded.slice(0, 20_000);
      }
    }

    const recentCommitDates = commitsRes.ok
      ? ((await commitsRes.json()) as Array<{ commit?: { author?: { date?: string } } }>)
          .map((c) => c.commit?.author?.date?.slice(0, 10) || "")
          .filter(Boolean)
      : [];

    return NextResponse.json({
      ok: true,
      repo: {
        fullName: String(repoData.full_name ?? `${owner}/${repo}`),
        description: String(repoData.description ?? ""),
        stars: Number(repoData.stargazers_count ?? 0),
        defaultBranch: String(repoData.default_branch ?? "main"),
        updatedAt: String(repoData.updated_at ?? ""),
        htmlUrl: `https://github.com/${owner}/${repo}`,
      },
      languages,
      rootFiles,
      readmeSnippet,
      recentCommitDates,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        code: "UPSTREAM_FAILED",
        message: err instanceof Error ? err.message : "Failed to inspect GitHub repository.",
      },
      { status: 502 }
    );
  }
}
