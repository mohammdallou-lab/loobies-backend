import { performance } from "node:perf_hooks";
import { writeFile } from "node:fs/promises";
export async function benchmark(base, { requests = 60, concurrency = 5 } = {}) {
  const samples = [];
  let cursor = 0,
    failures = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (cursor++ < requests) {
        const start = performance.now();
        try {
          const r = await fetch(base.replace(/\/$/, "") + "/products?size=10", {
            signal: AbortSignal.timeout(15000),
          });
          await r.arrayBuffer();
          if (!r.ok) failures++;
        } catch {
          failures++;
        }
        samples.push(performance.now() - start);
      }
    }),
  );
  samples.sort((a, b) => a - b);
  return {
    at: new Date().toISOString(),
    scenario: "public products, first page, page size 10",
    environment:
      "set explicitly by the runner; not a production capacity guarantee",
    requests,
    concurrency,
    failures,
    p50Ms: Number(samples[Math.floor(samples.length * 0.5)].toFixed(2)),
    p95Ms: Number(samples[Math.ceil(samples.length * 0.95) - 1].toFixed(2)),
    maxMs: Number(samples.at(-1).toFixed(2)),
  };
}
if (process.argv[1]?.replaceAll("\\", "/").endsWith("/benchmark.mjs")) {
  if (!process.env.API_BASE_URL)
    throw new Error("Set API_BASE_URL for the server under test");
  const result = await benchmark(process.env.API_BASE_URL);
  console.log(JSON.stringify(result, null, 2));
  if (process.env.PERFORMANCE_EXPORT_PATH)
    await writeFile(
      process.env.PERFORMANCE_EXPORT_PATH,
      JSON.stringify(result, null, 2) + "\n",
    );
  if (result.failures) process.exitCode = 1;
}
