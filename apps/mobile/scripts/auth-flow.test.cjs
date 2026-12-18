const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve, dirname } = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");
const { z } = require("zod");

function compile(file, mocks, globals = {}) {
  const filename = resolve(__dirname, "..", file);
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true }, fileName: filename,
  });
  const exports = {};
  vm.runInNewContext(outputText, { exports, ...globals, require(name) {
    if (name === "zod") return { z };
    if (Object.hasOwn(mocks, name)) return mocks[name];
    throw new Error(`Unexpected import ${name} in ${file}`);
  } }, { filename });
  return exports;
}

const sharedCache = new Map();
function shared(file) {
  const filename = resolve(__dirname, "../../../packages/shared/src", `${file}.ts`);
  if (sharedCache.has(filename)) return sharedCache.get(filename);
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const exports = {};
  sharedCache.set(filename, exports);
  vm.runInNewContext(outputText, { exports, require(name) {
    if (name === "zod") return { z };
    if (name.startsWith("./")) return shared(resolve(dirname(filename), name).split(/[\\/]/).pop());
    throw new Error(`Unexpected shared import ${name}`);
  } });
  return exports;
}

const schemas = shared("schemas");
const api = compile("src/api.ts", {});
const { parseJobId } = compile("src/jobs.ts", { "@workisto/shared": {}, "./api": {} });
const copy = { signIn: "Sign in", signInHint: "Use your account", identifier: "Email or mobile", password: "Password", invalidLogin: "Invalid login" };
const locale = { language: "en", copy, problem: (error) => error.code ?? error.kind ?? "failed" };
const { useAccessCopy } = compile("src/access-copy.ts", { "./api": api, "./candidate-copy": { useCandidateCopy: () => locale } });
const access = useAccessCopy().access;

function nodes(tree) {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!tree || typeof tree !== "object") return [];
  return [tree, ...nodes(tree.props?.children)];
}

function fixture({ mode, request, login, signIn = false } = {}) {
  const states = [], refs = [], effects = [], timers = new Map(), calls = [], navigation = [];
  let index = 0, refIndex = 0, effectIndex = 0, dirty = false, tree, clock = 100_000, nextTimer = 0;
  const requestApi = async (path, schema, options = {}) => {
    calls.push({ path, body: options.body });
    const result = request ? await request(path, options, calls) : path.includes("verify-email") ? { email_token: "email-proof-token" }
      : path.includes("verify-otp") ? { signup_token: "mobile-proof-token" }
      : path.endsWith("/register") ? { user: { id: 1 } } : path.endsWith("/reset-password") ? { ok: true } : { sent: true };
    return schema.parse(result);
  };
  const complete = compile("src/access-flow.ts", { "./api": { ...api, requestApi } });
  const jsx = (type, props) => ({ type, props });
  const hooks = {
    useState(initial) {
      const position = index++;
      if (!(position in states)) states[position] = initial;
      return [states[position], (value) => { const next = typeof value === "function" ? value(states[position]) : value; if (!Object.is(next, states[position])) { states[position] = next; dirty = true; } }];
    },
    useRef(initial) { return refs[refIndex++] ??= { current: initial }; },
    useEffect(effect, deps) {
      const position = effectIndex++, previous = effects[position];
      if (!previous || deps.some((value, key) => value !== previous.deps[key])) effects[position] = { effect, deps, run: true, cleanup: previous?.cleanup };
    },
  };
  const router = {
    dismissTo: (target) => navigation.push(target), replace: (target) => navigation.push(target),
    canGoBack: () => false, back: () => navigation.push("back"), push: (target) => navigation.push(target),
  };
  const { default: Screen } = compile(signIn ? "app/sign-in.tsx" : "app/account-access.tsx", {
    "@workisto/shared": schemas,
    "expo-web-browser": { openBrowserAsync: async () => {} },
    "expo-router": { useLocalSearchParams: () => ({ mode }), useRouter: () => router },
    react: hooks,
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "Fragment" },
    "react-native": { Text: "Text", View: "View", Pressable: "Pressable", StyleSheet: { create: (value) => value } },
    "../src/access-copy": { useAccessCopy },
    "../src/access-flow": complete,
    "../src/account-ui": { AccountPage: "AccountPage" },
    "../src/auth-ui": { AuthIntro: "AuthIntro", AuthSteps: "AuthSteps", AuthForm: "AuthForm", PasswordField: "PasswordField" },
    "../src/api": { ...api, requestApi },
    "../src/candidate-data": { ok: z.object({ ok: z.literal(true) }) },
    "../src/jobs": { parseJobId },
    "../src/session": { useSession: () => ({ signIn: async (...args) => { calls.push({ path: "login", args }); if (login) await login(...args); } }) },
    "../src/ui": { Action: "Action", Field: "Field", Icon: "Icon", color: {} },
  }, {
    Date: class extends Date { static now() { return clock; } },
    setInterval: (callback) => { timers.set(++nextTimer, callback); return nextTimer; },
    clearInterval: (id) => timers.delete(id),
  });
  function render() {
    let count = 0;
    do {
      if (++count > 12) throw new Error("Render loop");
      dirty = false; index = 0; refIndex = 0; effectIndex = 0; tree = Screen();
      for (const item of effects) if (item.run) { item.run = false; item.cleanup?.(); item.cleanup = item.effect(); }
    } while (dirty);
    return nodes(tree);
  }
  function field(label) { return render().find((node) => ["Field", "PasswordField"].includes(node.type) && node.props.label === label); }
  function action(label) { const result = render().find((node) => node.type === "Action" && node.props.label === label); assert.ok(result, `Action ${label} exists`); return result; }
  return {
    calls, navigation, render, field, action,
    edit(label, value) { const input = field(label); assert.ok(input, `Field ${label} exists`); input.props.onChangeText(value); render(); },
    consent() { render().find((node) => node.props?.accessibilityRole === "checkbox").props.onPress(); render(); },
    revealReferral() { render().find((node) => node.props?.accessibilityRole === "button" && node.props.accessibilityLabel === access.referral).props.onPress(); render(); },
    async click(label) { action(label).props.onPress(); await new Promise(setImmediate); render(); },
    advance(seconds) { clock += seconds * 1000; for (const callback of timers.values()) callback(); render(); },
    error() { return render().find((node) => node.props?.accessibilityRole === "alert")?.props.children; },
  };
}

function fill(app) {
  app.edit(access.name, "  Candidate Test  "); app.edit(access.email, " TEST@example.com ");
  app.edit(access.mobile, "9876543210"); app.edit(copy.password, "password123"); app.edit(access.confirmPassword, "password123");
}

test("registration validates consent, details and matching passwords before sending a code", async () => {
  const app = fixture(); fill(app);
  await app.click(access.emailCode); assert.equal(app.calls.length, 0);
  app.consent(); app.edit(access.confirmPassword, "different");
  await app.click(access.emailCode); assert.equal(app.error(), access.passwordsMismatch); assert.equal(app.calls.length, 0);
  app.edit(access.confirmPassword, "password123"); app.edit(access.mobile, "123");
  await app.click(access.whatsapp); assert.equal(app.calls.length, 0);
});

test("email signup normalizes details, verifies once, and completes with server-confirmed success", async () => {
  const app = fixture(); fill(app); app.consent();
  await app.click(access.emailCode);
  assert.equal(app.calls[0].body.email, "test@example.com"); assert.equal(app.calls[0].body.purpose, "signup");
  assert.equal(app.field(access.email), undefined);
  app.edit(access.otp, "123 456"); await app.click(access.finish);
  const request = app.calls.find((call) => call.path.endsWith("/register"));
  assert.equal(request.body.name, "Candidate Test"); assert.equal(request.body.mobile, "+919876543210"); assert.equal(request.body.role, "candidate");
  assert.equal(request.body.email_token, "email-proof-token");
  assert.ok(app.render().some((node) => node.props?.title === access.created));
});

test("WhatsApp signup uses mobile proof and preserves referral attribution", async () => {
  const app = fixture(); fill(app); app.consent();
  assert.equal(app.field(access.referral), undefined);
  app.revealReferral(); app.edit(access.referral, "ARC-TEST");
  await app.click(access.whatsapp); app.edit(access.otp, "123456"); await app.click(access.finish);
  assert.equal(app.calls[0].body.mobile, "+919876543210"); assert.equal(app.calls[0].body.channel, "whatsapp");
  const final = app.calls.find((call) => call.path.endsWith("/register"));
  assert.equal(final.body.signup_token, "mobile-proof-token"); assert.equal(final.body.referral_code, "ARC-TEST");
});

test("registration retry reuses consumed-code proof after a network failure", async () => {
  let attempts = 0;
  const app = fixture({ request: (path) => {
    if (path.endsWith("/register")) { if (++attempts === 1) throw new api.ApiError("network"); return { user: { id: 1 } }; }
    return path.includes("verify-email") ? { email_token: "proof" } : { sent: true };
  } });
  fill(app); app.consent(); await app.click(access.emailCode); app.edit(access.otp, "123456");
  await app.click(access.finish); assert.equal(app.error(), "network"); assert.equal(app.field(access.otp).props.editable, false);
  await app.click(access.finish);
  assert.equal(app.calls.filter((call) => call.path.includes("verify-email")).length, 1);
  assert.equal(attempts, 2); assert.ok(app.render().some((node) => node.props?.title === access.created));
});

test("wrong codes stay recoverable and do not register an account", async () => {
  const app = fixture({ request: (path) => { if (path.includes("verify-email")) throw new api.ApiError("http", 400, undefined, "otp_invalid"); return { sent: true }; } });
  fill(app); app.consent(); await app.click(access.emailCode); app.edit(access.otp, "123456"); await app.click(access.finish);
  assert.equal(app.error(), access.wrongCode); assert.equal(app.field(access.otp).props.editable, true);
  assert.equal(app.calls.some((call) => call.path.endsWith("/register")), false);
});

test("resend cooldown survives changing details and a new code uses the updated destination", async () => {
  const app = fixture(); fill(app); app.consent(); await app.click(access.emailCode);
  assert.equal(app.action(access.resendIn(30)).props.disabled, true);
  await app.click(access.change); await app.click(access.resendIn(30)); assert.equal(app.calls.length, 1);
  app.advance(31); app.edit(access.email, "other@example.com"); await app.click(access.emailCode);
  assert.equal(app.calls[1].body.email, "other@example.com");
});

test("password reset uses the reset purpose and confirms the new password before submission", async () => {
  const app = fixture({ mode: "reset" }); app.edit(access.email, "TEST@example.com");
  await app.click(access.emailCode); assert.equal(app.calls[0].body.purpose, "reset");
  app.edit(copy.password, "newpassword"); app.edit(access.confirmPassword, "different"); app.edit(access.otp, "123456");
  await app.click(access.savePassword); assert.equal(app.calls.length, 1); assert.equal(app.error(), access.passwordsMismatch);
  app.edit(access.confirmPassword, "newpassword"); await app.click(access.savePassword);
  assert.equal(app.calls[1].path, "/api/auth/reset-password"); assert.equal(app.calls[1].body.email, "test@example.com");
  assert.ok(app.render().some((node) => node.props?.title === access.resetDone));
});

test("rapid double taps send one login and failed credentials retain the form without navigating", async () => {
  let reject;
  const app = fixture({ signIn: true, login: () => new Promise((_, fail) => { reject = fail; }) });
  app.edit(copy.identifier, "candidate@example.com"); app.edit(copy.password, "password123");
  const action = app.action(copy.signIn); action.props.onPress(); action.props.onPress();
  assert.equal(app.calls.length, 1); reject(new api.ApiError("http", 401, undefined, "invalid_credentials"));
  await new Promise(setImmediate); assert.equal(app.error(), "invalid_credentials");
  assert.equal(app.navigation.length, 0); assert.equal(app.field(copy.identifier).props.value, "candidate@example.com");
});

test("rapid code requests do not send duplicate messages, and a delivery failure allows email fallback", async () => {
  let fail;
  const app = fixture({ request: (path) => path.endsWith("/send-otp") ? new Promise((_, reject) => { fail = reject; }) : { sent: true } });
  fill(app); app.consent();
  const action = app.action(access.whatsapp); action.props.onPress(); action.props.onPress();
  assert.equal(app.calls.length, 1);
  fail(new api.ApiError("http", 502, undefined, "otp_delivery_failed"));
  await new Promise(setImmediate); assert.equal(app.error(), access.deliveryFailed);
  await app.click(access.emailCode);
  assert.equal(app.calls.length, 2); assert.equal(app.calls[1].path, "/api/auth/send-email-otp");
});

test("the requested code stays bound to its original registration details", async () => {
  const app = fixture(); fill(app); app.consent();
  const staleEmailField = app.field(access.email);
  await app.click(access.emailCode);
  staleEmailField.props.onChangeText("changed@example.com");
  app.edit(access.otp, "123456"); await app.click(access.finish);
  assert.equal(app.calls.find((call) => call.path.endsWith("/verify-email-otp")).body.email, "test@example.com");
  assert.equal(app.calls.find((call) => call.path.endsWith("/register")).body.email, "test@example.com");
});

test("an expired verification proof is cleared so a fresh code can be requested", async () => {
  const app = fixture({ request: (path) => {
    if (path.endsWith("/register")) throw new api.ApiError("http", 401, undefined, "email_token_expired");
    return path.includes("verify-email") ? { email_token: "expired-proof" } : { sent: true };
  } });
  fill(app); app.consent(); await app.click(access.emailCode); app.edit(access.otp, "123456"); await app.click(access.finish);
  assert.equal(app.error(), access.wrongCode); assert.equal(app.field(access.otp).props.editable, true);
  app.advance(31); await app.click(access.resend);
  assert.equal(app.calls.filter((call) => call.path.endsWith("/send-email-otp")).length, 2);
  assert.equal(app.field(access.otp).props.value, "");
});
