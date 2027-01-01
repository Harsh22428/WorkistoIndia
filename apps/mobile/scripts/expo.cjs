const { spawnSync } = require("node:child_process");
const { delimiter, dirname, join, resolve } = require("node:path");
const { inspectMobileEnv, printReport, readMobileEnv } = require("./mobile-config.cjs");

const appRoot = resolve(__dirname, "..");
let expoRoot;
try {
  expoRoot = dirname(require.resolve("expo/package.json"));
} catch {
  console.error("Mobile dependencies are missing. Run npm.cmd ci from the repository root first.");
  process.exit(1);
}

if (process.argv[2] === "start" && !process.argv.slice(3).some((argument) => argument === "--help" || argument === "-h")) {
  const report = inspectMobileEnv(readMobileEnv(appRoot), { allowHttpApi: !process.argv.includes("--no-dev") });
  printReport(report);
  if (report.errors.length) {
    console.error("\nFix apps/mobile/.env.local, then run npm.cmd run mobile again. For setup help: npm.cmd run mobile:setup");
    process.exit(1);
  }
}

// Expo's Metro worker is hoisted by npm. It needs to resolve Expo from the
// Android workspace, which uses a different React version than the website.
const result = spawnSync(process.execPath, [join(expoRoot, "bin", "cli"), ...process.argv.slice(2)], {
  cwd: appRoot,
  env: {
    ...process.env,
    NODE_PATH: [join(appRoot, "node_modules"), process.env.NODE_PATH].filter(Boolean).join(delimiter),
  },
  stdio: "inherit",
});

if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;
