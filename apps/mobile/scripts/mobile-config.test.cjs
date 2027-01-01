const assert = require("node:assert/strict");
const { mkdtempSync, writeFileSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { test } = require("node:test");
const { inspectMobileEnv, readMobileEnv } = require("./mobile-config.cjs");

const valid = {
  EXPO_PUBLIC_API_BASE_URL: "https://api.jobodaya.test",
  EXPO_PUBLIC_SUPABASE_URL: "https://project.supabase.co",
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_public_test_key",
  EXPO_PUBLIC_WEB_BASE_URL: "https://jobodaya.test",
};

test("rejects the setup mistakes that would otherwise break startup or duplicate /api", () => {
  for (const value of ["hhttps://app.test", "https://app.test/api", "https://app.test/?x=1", "https://user:secret@app.test", "https:\\app.test", "https://your-staging-api.example.com"]) {
    const report = inspectMobileEnv({ ...valid, EXPO_PUBLIC_API_BASE_URL: value });
    assert.ok(report.errors.some((error) => error.startsWith("EXPO_PUBLIC_API_BASE_URL")));
    assert.ok(!report.errors.join().includes("user:secret"));
  }
  assert.deepEqual(inspectMobileEnv(valid).errors, []);
});

test("allows HTTP API only for development and warns about phone localhost", () => {
  const env = { ...valid, EXPO_PUBLIC_API_BASE_URL: "http://localhost:4000" };
  assert.equal(inspectMobileEnv(env).errors.length, 0);
  assert.ok(inspectMobileEnv(env).warnings.some((warning) => warning.includes("physical phone")));
  assert.ok(inspectMobileEnv(env, { allowHttpApi: false }).errors.length > 0);
  assert.ok(inspectMobileEnv({ ...valid, EXPO_PUBLIC_WEB_BASE_URL: "http://192.168.1.2:3000" }).errors.length > 0);
});

test("accepts public Supabase keys and rejects privileged credentials without exposing them", () => {
  const jwt = (role) => `header.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.signature`;
  assert.equal(inspectMobileEnv({ ...valid, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: jwt("anon") }).errors.length, 0);
  for (const key of [jwt("service_role"), "sb_secret_private", "your-publishable-key"]) {
    const { errors } = inspectMobileEnv({ ...valid, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key });
    assert.ok(errors.length > 0);
    assert.ok(!errors.join().includes(key));
  }
});

test("follows Expo development env precedence and preserves shell overrides", () => {
  const dir = mkdtempSync(join(tmpdir(), "jobodaya-env-"));
  try {
    writeFileSync(join(dir, ".env"), "SETTING=base\nONLY_BASE=value\n");
    writeFileSync(join(dir, ".env.local"), "SETTING=local\n");
    writeFileSync(join(dir, ".env.development.local"), "SETTING=development-local\n");
    assert.equal(readMobileEnv(dir, {}).SETTING, "development-local");
    assert.equal(readMobileEnv(dir, { SETTING: "shell" }).SETTING, "shell");
    assert.equal(readMobileEnv(dir, {}).ONLY_BASE, "value");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
