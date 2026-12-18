const { existsSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const { parse } = require("dotenv");

const publicSettings = [
  "EXPO_PUBLIC_API_BASE_URL",
  "EXPO_PUBLIC_SUPABASE_URL",
  "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "EXPO_PUBLIC_WEB_BASE_URL",
];

function readMobileEnv(appRoot, inherited = process.env) {
  const env = { ...inherited };
  const mode = inherited.NODE_ENV || "development";
  for (const name of [`.env.${mode}.local`, ...(mode === "test" ? [] : [".env.local"]), `.env.${mode}`, ".env"]) {
    const file = join(appRoot, name);
    if (!existsSync(file)) continue;
    for (const [key, value] of Object.entries(parse(readFileSync(file)))) {
      if (env[key] === undefined) env[key] = value;
    }
  }
  return env;
}

function isPublicKey(value) {
  if (typeof value !== "string") return false;
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(value.trim())) return true;
  try {
    const parts = value.trim().split(".");
    return parts.length === 3 && JSON.parse(Buffer.from(parts[1], "base64url")).role === "anon";
  } catch {
    return false;
  }
}

function inspectMobileEnv(env, { allowHttpApi = true } = {}) {
  const errors = [];
  const warnings = [];
  const urls = {};
  for (const name of publicSettings.filter((name) => !name.endsWith("KEY"))) {
    const value = env[name]?.trim();
    if (!value) {
      errors.push(`${name} is missing. Fill it in apps/mobile/.env.local.`);
      continue;
    }
    let url;
    try { url = new URL(value); } catch { /* Show an actionable message without printing the value. */ }
    const api = name === "EXPO_PUBLIC_API_BASE_URL";
    const scheme = url && (url.protocol === "https:" || (api && allowHttpApi && url.protocol === "http:"));
    if (!url || !scheme || /[\\\s]/.test(value) || url.username || url.password || url.pathname !== "/" || url.search || url.hash || (!api && url.port)) {
      errors.push(`${name} must be a plain ${api && allowHttpApi ? "HTTP or HTTPS" : "HTTPS"} origin, such as ${api ? "https://api.your-domain.com" : "https://your-domain.com"}. Remove /api, other paths, query strings and backslashes; check https:// for typos.`);
      continue;
    }
    if (url.hostname === "example.com" || url.hostname.endsWith(".example.com") || url.hostname.startsWith("your-")) {
      errors.push(`${name} still contains an example address. Use your deployed service's actual origin.`);
      continue;
    }
    urls[name] = url.origin;
    if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
      warnings.push(`${name} uses localhost. On a physical phone this points to the phone, not your PC. Use a reachable HTTPS deployment or your PC's LAN address for the development API.`);
    } else if (url.protocol === "http:") {
      warnings.push(`${name} uses HTTP for local development. Use HTTPS for staging and native release builds.`);
    }
  }
  const key = env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!key?.trim()) errors.push("EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing. Use the Supabase publishable key or legacy anon key.");
  else if (!isPublicKey(key)) errors.push("EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be a Supabase publishable or legacy anon key. Server secret and service_role keys must never be bundled in the mobile app.");
  return { errors, warnings, urls };
}

function printReport(report) {
  for (const error of report.errors) console.error(`  ERROR: ${error}`);
  for (const warning of report.warnings) console.warn(`  NOTE: ${warning}`);
}

module.exports = { readMobileEnv, inspectMobileEnv, printReport };
