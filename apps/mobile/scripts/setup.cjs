const { constants, copyFileSync, existsSync } = require("node:fs");
const { resolve } = require("node:path");
const { inspectMobileEnv, printReport, readMobileEnv } = require("./mobile-config.cjs");

const appRoot = resolve(__dirname, "..");
const target = resolve(appRoot, ".env.local");
if (existsSync(target)) {
  console.log("Kept your existing apps/mobile/.env.local unchanged.");
} else {
  copyFileSync(resolve(appRoot, ".env.example"), target, constants.COPYFILE_EXCL);
  console.log("Created apps/mobile/.env.local. Fill in its four public API, Supabase and website settings.");
}
const report = inspectMobileEnv(readMobileEnv(appRoot));
printReport(report);
console.log("\nExpo Go setup: no Android Studio, Java, or Firebase file required.");
console.log("Keep JOBODAYA_GOOGLE_SERVICES_FILE empty for Expo Go; it is only used by native builds.");
console.log(report.errors.length
  ? "After filling in .env.local, run npm.cmd run mobile:check from the repository root."
  : "Settings look valid. Run npm.cmd run mobile from the repository root, then scan the QR code with Expo Go on the same Wi-Fi.");
