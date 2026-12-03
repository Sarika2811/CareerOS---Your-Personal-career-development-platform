import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/ai/rateLimit";

export const runtime = "nodejs";
export const maxDuration = 20;

export interface NormalizedJob {
  id: string;
  title: string;
  company: string;
  location: string;
  category: string;
  jobType: string;
  publishedAt: string;
  source: "Remotive" | "Adzuna";
  sourceUrl: string;
  attributionText: string;
  attributionUrl: string;
}

interface CacheEntry {
  ts: number;
  items: NormalizedJob[];
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const UPSTREAM_SPACING_MS = 30 * 1000;
const queryCache = new Map<string, CacheEntry>();
let lastUpstreamCallAt = 0;

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`jobs:${ip}`, 15, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        message: `Too many job searches. Retry in ${rate.retryAfterSeconds}s.`,
      },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  const { searchParams } = new URL(request.url);
  const search = (searchParams.get("search") || "").trim().slice(0, 80);
  const category = (searchParams.get("category") || "").trim().slice(0, 40);
  const limit = Math.min(20, Math.max(1, Number(searchParams.get("limit") || 12)));
  const cacheKey = `${search.toLowerCase()}::${category.toLowerCase()}::${limit}`;

  const cached = queryCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return NextResponse.json({
      ok: true,
      cached: true,
      items: cached.items,
      notice: "Remote-focused live feed via Remotive. Always verify eligibility on the official listing.",
    });
  }

  if (Date.now() - lastUpstreamCallAt < UPSTREAM_SPACING_MS) {
    const anyRecent = Array.from(queryCache.values())[0];
    if (anyRecent) {
      return NextResponse.json({
        ok: true,
        cached: true,
        items: anyRecent.items.slice(0, limit),
        notice: "Showing recently cached remote results to respect upstream rate spacing.",
      });
    }
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        message: "Waiting 30s between upstream job feed refreshes. Use the deep links below or retry shortly.",
      },
      { status: 429, headers: { "Retry-After": "15" } }
    );
  }

  try {
    lastUpstreamCallAt = Date.now();
    const url = new URL("https://remotive.com/api/remote-jobs");
    if (search) url.searchParams.set("search", search);
    if (category) url.searchParams.set("category", category);
    url.searchParams.set("limit", String(limit));

    const res = await fetch(url.toString(), {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      return NextResponse.json(
        {
          ok: false,
          code: "UPSTREAM_FAILED",
          message: `Remotive API returned HTTP ${res.status}. Use the platform search links below.`,
        },
        { status: 502 }
      );
    }

    const data = (await res.json()) as { jobs?: Array<Record<string, unknown>> };
    const items: NormalizedJob[] = (data.jobs ?? []).slice(0, limit).map((j) => ({
      id: `remotive-${String(j.id ?? Math.random())}`,
      title: String(j.title ?? "Remote Role"),
      company: String(j.company_name ?? "Company"),
      location: String(j.candidate_required_location ?? "Remote"),
      category: String(j.category ?? "Software"),
      jobType: String(j.job_type ?? "remote"),
      publishedAt: String(j.publication_date ?? ""),
      source: "Remotive",
      sourceUrl: String(j.url ?? "https://remotive.com/"),
      attributionText: "Via Remotive (View original listing)",
      attributionUrl: String(j.url ?? "https://remotive.com/"),
    }));

    // Optional Adzuna merge when ADZUNA_APP_ID & ADZUNA_APP_KEY are configured
    const adzunaId = process.env.ADZUNA_APP_ID?.trim();
    const adzunaKey = process.env.ADZUNA_APP_KEY?.trim();
    if (adzunaId && adzunaKey) {
      try {
        const adzUrl = new URL("https://api.adzuna.com/v1/api/jobs/in/search/1");
        adzUrl.searchParams.set("app_id", adzunaId);
        adzUrl.searchParams.set("app_key", adzunaKey);
        adzUrl.searchParams.set("results_per_page", "5");
        if (search) adzUrl.searchParams.set("what", search);
        const adzRes = await fetch(adzUrl.toString(), {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(5000),
        });
        if (adzRes.ok) {
          const adzData = (await adzRes.json()) as { results?: Array<Record<string, unknown>> };
          for (const a of adzData.results ?? []) {
            const comp = a.company as Record<string, unknown> | undefined;
            const loc = a.location as Record<string, unknown> | undefined;
            const cat = a.category as Record<string, unknown> | undefined;
            items.push({
              id: `adzuna-${String(a.id ?? Math.random())}`,
              title: String(a.title ?? "Role"),
              company: String(comp?.display_name ?? "Company"),
              location: String(loc?.display_name ?? "India"),
              category: String(cat?.label ?? "Tech"),
              jobType: String(a.contract_time ?? "full_time"),
              publishedAt: String(a.created ?? ""),
              source: "Adzuna",
              sourceUrl: String(a.redirect_url ?? "https://www.adzuna.in/"),
              attributionText: "Via Adzuna (View original listing)",
              attributionUrl: String(a.redirect_url ?? "https://www.adzuna.in/"),
            });
          }
        }
      } catch {
        // Skip optional Adzuna silently if upstream fails
      }
    }

    queryCache.set(cacheKey, { ts: Date.now(), items });

    return NextResponse.json({
      ok: true,
      cached: false,
      items,
      notice: "Remote-focused live feed via Remotive. Always verify eligibility on the official listing.",
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        code: "UPSTREAM_FAILED",
        message:
          err instanceof Error
            ? `Could not reach Remotive (${err.message}). Use the deep links or JD X-ray.`
            : "Could not reach Remotive.",
      },
      { status: 502 }
    );
  }
}
