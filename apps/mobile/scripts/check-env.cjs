const { resolve } = require("node:path");
const { inspectMobileEnv, printReport, readMobileEnv } = require("./mobile-config.cjs");

async function main() {
  const report = inspectMobileEnv(readMobileEnv(resolve(__dirname, "..")));
  printReport(report);
  if (report.errors.length) {
    process.exitCode = 1;
    return;
  }
  console.log("Mobile environment settings look valid. No credentials were printed.");
  if (!process.argv.includes("--network")) {
    console.log("To check the public API and website connections too, run npm.cmd run mobile:check -- --network.");
    return;
  }
  const api = report.urls.EXPO_PUBLIC_API_BASE_URL;
  const probes = [
    ["API health", `${api}/health`, (body) => body?.ok === true],
    ["Job discovery API", `${api}/api/jobs?limit=1`, (body) => Array.isArray(body?.jobs)],
    ["Website", report.urls.EXPO_PUBLIC_WEB_BASE_URL],
  ];
  for (const [label, url, validate] of probes) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(10_000), headers: { Accept: validate ? "application/json" : "text/html" } });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      if (validate && !validate(await response.json())) throw new Error("unexpected response; check that this is the Jobodaya backend");
      else if (!validate) await response.body?.cancel();
      console.log(`  OK: ${label}`);
    } catch (error) {
      console.error(`  FAILED: ${label} (${error.name === "TimeoutError" ? "timed out" : /^HTTP \d+$/.test(error.message) ? error.message : "unreachable or unexpected response"}). Check the deployment and this service's configured origin.`);
      process.exitCode = 1;
    }
  }
  console.log("This checks connectivity from your PC. Your phone must also be able to reach these services; a Metro tunnel does not expose the backend API.");
}

main().catch(() => { console.error("Mobile connection check could not complete."); process.exitCode = 1; });
