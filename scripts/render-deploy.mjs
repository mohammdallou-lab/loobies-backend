const {
  RENDER_API_KEY: key,
  RENDER_SERVICE_ID: service,
  API_BASE_URL: base,
  DEPLOY_COMMIT: commit,
} = process.env;
if (
  !key ||
  !/^srv-[a-z0-9]+$/.test(service ?? "") ||
  !/^https:\/\//.test(base ?? "") ||
  !/^[a-f0-9]{40}$/.test(commit ?? "")
)
  throw new Error(
    "Configure deployment secrets, API_BASE_URL and the exact commit SHA",
  );
const api = "https://api.render.com/v1/services/" + service + "/deploys";
async function call(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error("Render API returned " + response.status);
  return response.json();
}
const deploy = await call(api, {
  method: "POST",
  body: JSON.stringify({ commitId: commit, clearCache: "do_not_clear" }),
});
if (!deploy.id) throw new Error("Render returned no deployment ID");
const deadline = Date.now() + 20 * 60 * 1000;
let live = false;
while (Date.now() < deadline) {
  const state = await call(api + "/" + deploy.id);
  console.log("Deployment state: " + state.status);
  if (state.status === "live") {
    live = true;
    break;
  }
  if (
    ["build_failed", "update_failed", "canceled", "deactivated"].includes(
      state.status,
    )
  )
    throw new Error("Deployment failed");
  await new Promise((resolve) => setTimeout(resolve, 15000));
}
if (!live) throw new Error("Deployment did not become live before timeout");
for (const path of ["/health", "version", "/products?size=1"]) {
  const url = base.replace(/\/$/, "") + "/" + path.replace(/^\//, "");
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error("Smoke check failed: " + path);
  if (path === "version" && (await response.json()).commit !== commit)
    throw new Error("Live commit differs from tested commit");
}
console.log("Exact-commit deploy and smoke checks passed.");
