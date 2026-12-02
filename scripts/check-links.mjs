import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const resources = JSON.parse(fs.readFileSync(path.join(root, "data/resources.json"), "utf8"));
const opportunities = JSON.parse(fs.readFileSync(path.join(root, "data/opportunities.json"), "utf8"));

const urls = [
  ...resources.map((r) => ({ source: `resources:${r.id}`, url: r.url })),
  ...opportunities.map((o) => ({ source: `opportunities:${o.id}`, url: o.url })),
];

let failed = 0;

async function checkOne(item) {
  try {
    let res = await fetch(item.url, {
      method: "HEAD",
      redirect: "follow",
      headers: { "User-Agent": "CareerOS-LinkChecker/1.0" },
      signal: AbortSignal.timeout(10000),
    });
    if (res.status === 405 || res.status === 403) {
      res = await fetch(item.url, {
        method: "GET",
        redirect: "follow",
        headers: { "User-Agent": "Mozilla/5.0 CareerOS-LinkChecker/1.0" },
        signal: AbortSignal.timeout(10000),
      });
    }
    // Note: some sites (Cloudflare/bot protection) return 403 to scripts while alive in browser; report clearly
    if (res.ok || res.status === 403 || res.status === 429) {
      console.log(`OK (${res.status}): ${item.source} -> ${item.url}`);
    } else {
      console.error(`FAIL (${res.status}): ${item.source} -> ${item.url}`);
      failed += 1;
    }
  } catch (err) {
    console.error(`ERR: ${item.source} -> ${item.url} (${err.message})`);
    failed += 1;
  }
}

for (const item of urls) {
  await checkOne(item);
}

if (failed > 0) {
  console.error(`\nLink check finished with ${failed} failure(s).`);
  process.exit(1);
}
console.log(`\nAll ${urls.length} dataset URLs checked cleanly.`);
