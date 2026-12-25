const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");
const { z } = require("zod");

function loadSource(file, mocks = {}, globals = {}) {
  const filename = resolve(__dirname, "..", file);
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    fileName: filename,
  });
  const exports = {};
  vm.runInNewContext(outputText, {
    exports, URL, AbortController, FormData, TextEncoder, TextDecoder, setTimeout, clearTimeout,
    __DEV__: true, process: { env: {} },
    require(name) {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (name === "zod") return require("zod");
      throw new Error(`Unexpected import: ${name}`);
    },
    ...globals,
  }, { filename });
  return exports;
}

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

const api = loadSource("src/api.ts");

test("base URLs are plain origins, preventing duplicate /api and credential leaks", () => {
  assert.equal(api.httpBase(" https://api.example.com/ "), "https://api.example.com");
  assert.equal(api.httpBase("http://192.168.1.2:4000", true), "http://192.168.1.2:4000");
  for (const value of [undefined, "", "https:api.example.com", "https:\\api.example.com", "hhttps://api.example.com", "https://api.example.com/api", "https://api.example.com/?key=x", "https://api.example.com/#x", "https://user:password@api.example.com", "http://api.example.com"]) {
    assert.throws(() => api.httpBase(value), (error) => error.kind === "configuration");
  }
});

function storageFixture() {
  const secure = new Map();
  const values = new Map();
  let generated = 0;
  let failNextWrite = false;
  let pause;
  const makeKey = (id) => ({ id, encoded: async () => id });
  const storage = loadSource("src/session-storage.ts", {
    "@react-native-async-storage/async-storage": {
      getItem: async (key) => values.get(key) ?? null,
      setItem: async (key, value) => {
        if (failNextWrite) { failNextWrite = false; throw new Error("disk unavailable"); }
        values.set(key, value);
      },
      removeItem: async (key) => { values.delete(key); },
    },
    "expo-secure-store": {
      getItemAsync: async (key) => secure.get(key) ?? null,
      setItemAsync: async (key, value) => { secure.set(key, value); },
      deleteItemAsync: async (key) => { secure.delete(key); },
    },
    "expo-crypto": {
      AESKeySize: { AES256: 256 },
      AESEncryptionKey: { generate: async () => makeKey(String(++generated)), import: async (key) => makeKey(key) },
      AESSealedData: { fromCombined: JSON.parse },
      aesEncryptAsync: async (bytes, key) => {
        const text = new TextDecoder().decode(bytes);
        if (pause && text === "first") { pause.entered.resolve(); await pause.release.promise; }
        return { combined: async () => JSON.stringify({ text, key: key.id }) };
      },
      aesDecryptAsync: async (encrypted, key) => {
        if (encrypted.key !== key.id) throw new Error("wrong encryption key");
        return new TextEncoder().encode(encrypted.text);
      },
    },
  }).sessionStorage;
  return {
    storage, secure, values, generated: () => generated,
    failWrite: () => { failNextWrite = true; },
    pauseFirst: () => (pause = { entered: deferred(), release: deferred() }),
  };
}

test("concurrent first session writes keep one matching encryption key and the latest value", async () => {
  const app = storageFixture();
  const pause = app.pauseFirst();
  const first = app.storage.setItem("session", "first");
  await pause.entered.promise;
  const second = app.storage.setItem("session", "second");
  await new Promise(setImmediate);
  pause.release.resolve();
  await Promise.all([first, second]);
  assert.equal(await app.storage.getItem("session"), "second");
  assert.equal(app.generated(), 1);
});

test("sign-out removal wins over a pending session write", async () => {
  const app = storageFixture();
  const pause = app.pauseFirst();
  const writing = app.storage.setItem("session", "first");
  await pause.entered.promise;
  const removing = app.storage.removeItem("session");
  pause.release.resolve();
  await Promise.all([writing, removing]);
  assert.equal(await app.storage.getItem("session"), null);
  assert.equal(app.secure.size, 0);
  assert.equal(app.values.size, 0);
});

test("storage queues recover from failures and corrupted sessions are removed", async () => {
  const app = storageFixture();
  app.failWrite();
  await assert.rejects(app.storage.setItem("session", "failed"), /disk unavailable/);
  await app.storage.setItem("session", "recovered");
  assert.equal(await app.storage.getItem("session"), "recovered");
  app.values.set("jobodaya.value.session", "invalid json");
  assert.equal(await app.storage.getItem("session"), null);
  assert.equal(app.secure.size, 0);
  assert.equal(app.values.size, 0);
});

function sessionFixture({ endpoint, refreshError } = {}) {
  let currentState;
  let stored = { access_token: "token-1", refresh_token: "refresh-1", user: { id: "auth-1" } };
  let cacheClears = 0;
  let signOuts = 0;
  let refreshes = 0;
  let requests = 0;
  let login;
  let clearing;
  const auth = {
    getSession: async () => ({ data: { session: stored }, error: null }),
    refreshSession: async () => {
      refreshes++;
      return { data: { session: refreshError ? null : stored }, error: refreshError };
    },
    stopAutoRefresh: async () => {
      if (clearing) { clearing.entered.resolve(); await clearing.release.promise; }
    },
    signOut: async () => { signOuts++; stored = null; return { error: null }; },
    setSession: async (session) => {
      stored = { ...session, user: { id: "auth-2" } };
      return { data: { session: stored }, error: null };
    },
  };
  const requestApi = async (path, _schema, options) => {
    if (path === "/api/auth/me") return { user: { id: options.token === "token-2" ? 2 : 1, role: "candidate" } };
    if (path === "/api/auth/login") return login ? login.promise : { session: { access_token: "token-2", refresh_token: "refresh-2" } };
    requests++;
    return endpoint ? endpoint(requests) : { ok: true };
  };
  const cache = { removeQueries: () => { cacheClears++; }, getMutationCache: () => ({ clear() {} }) };
  const session = loadSource("src/session.tsx", {
    "react-native-url-polyfill/auto": {},
    "@supabase/supabase-js": { createClient: () => ({ auth }), processLock() {}, isAuthRetryableFetchError: (error) => !!error?.retryable },
    "@tanstack/react-query": { useQueryClient: () => cache },
    react: {
      createContext: () => ({ Provider: "provider" }),
      useCallback: (value) => value, useMemo: (value) => value(), useEffect() {},
      useRef: (value) => ({ current: value }),
      useState: (value) => { currentState = value; return [value, (next) => { currentState = next; }]; },
    },
    "react/jsx-runtime": { jsx: (_type, props) => props.value },
    "react-native": { AppState: {} },
    "./api": { ...api, requestApi },
    "./session-storage": { sessionStorage: { removeItem: async () => {} } },
    "./push": { stopPush: async () => {} },
  }, { process: { env: { EXPO_PUBLIC_SUPABASE_URL: "https://project.supabase.co", EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test" } } }).SessionProvider({ children: null });
  return {
    session,
    state: () => currentState,
    stats: () => ({ cacheClears, signOuts, refreshes, requests, storedAuthId: stored?.user.id }),
    pauseLogin: () => (login = deferred()),
    pauseClear: () => (clearing = { entered: deferred(), release: deferred() }),
  };
}

test("a terminal read 401 refreshes once then clears the candidate session and caches", async () => {
  const app = sessionFixture({ endpoint: () => { throw new api.ApiError("http", 401, undefined, "invalid_token"); } });
  await app.session.restore();
  const initialClears = app.stats().cacheClears;
  await assert.rejects(app.session.candidateRequest(1, "/api/candidate/profile", z.any()), (error) => error.status === 401);
  assert.equal(app.stats().requests, 2);
  assert.equal(app.stats().refreshes, 1);
  assert.equal(app.stats().signOuts, 1);
  assert.ok(app.stats().cacheClears > initialClears);
  assert.equal(app.state().status, "guest");
});

test("a rejected mutation is never replayed and invalidates its rejected session", async () => {
  const app = sessionFixture({ endpoint: () => { throw new api.ApiError("http", 401, undefined, "invalid_token"); } });
  await app.session.restore();
  await assert.rejects(app.session.candidateRequest(1, "/api/candidate/apply-job", z.any(), { method: "POST" }), (error) => error.status === 401);
  assert.equal(app.stats().requests, 1);
  assert.equal(app.stats().refreshes, 0);
  assert.equal(app.stats().signOuts, 1);
  assert.equal(app.state().status, "guest");
});

test("action-level 403 and refresh network errors preserve candidate access", async () => {
  const action = sessionFixture({ endpoint: () => { throw new api.ApiError("http", 403, undefined, "forbidden"); } });
  await action.session.restore();
  await assert.rejects(action.session.candidateRequest(1, "/api/candidate/profile", z.any()), (error) => error.status === 403);
  assert.equal(action.state().status, "candidate");
  assert.equal(action.stats().signOuts, 0);
  const network = sessionFixture({ endpoint: () => { throw new api.ApiError("http", 401, undefined, "invalid_token"); }, refreshError: { retryable: true } });
  await network.session.restore();
  await assert.rejects(network.session.candidateRequest(1, "/api/candidate/profile", z.any()), (error) => error.kind === "network");
  assert.equal(network.state().status, "candidate");
  assert.equal(network.stats().signOuts, 0);
});

test("an explicitly suspended account is signed out without a refresh loop", async () => {
  const app = sessionFixture({ endpoint: () => { throw new api.ApiError("http", 403, undefined, "account_suspended"); } });
  await app.session.restore();
  await assert.rejects(app.session.candidateRequest(1, "/api/candidate/profile", z.any()), (error) => error.code === "account_suspended");
  assert.equal(app.state().status, "guest");
  assert.equal(app.stats().signOuts, 1);
  assert.equal(app.stats().refreshes, 0);
});

test("a delayed old 401 cannot cancel a new sign-in or sign out the new account", async () => {
  const delayed = deferred();
  const app = sessionFixture({ endpoint: () => delayed.promise });
  await app.session.restore();
  const request = app.session.candidateRequest(1, "/api/candidate/profile", z.any());
  await new Promise(setImmediate);
  const login = app.pauseLogin();
  const signingIn = app.session.signIn("second@example.com", "password");
  delayed.reject(new api.ApiError("http", 401, undefined, "invalid_token"));
  await assert.rejects(request, (error) => error.status === 401);
  login.resolve({ session: { access_token: "token-2", refresh_token: "refresh-2" } });
  await signingIn;
  assert.equal(app.state().status, "candidate");
  assert.equal(app.state().account.id, 2);
  assert.equal(app.stats().signOuts, 0);
  assert.equal(app.stats().refreshes, 0);
});

test("an old session cleanup completes before a new session is persisted", async () => {
  const app = sessionFixture({ endpoint: () => { throw new api.ApiError("http", 401, undefined, "invalid_token"); } });
  await app.session.restore();
  const clearing = app.pauseClear();
  const request = assert.rejects(app.session.candidateRequest(1, "/api/candidate/profile", z.any()), (error) => error.status === 401);
  await clearing.entered.promise;
  const signingIn = app.session.signIn("second@example.com", "password");
  await new Promise(setImmediate);
  clearing.release.resolve();
  await Promise.all([request, signingIn]);
  assert.equal(app.state().status, "candidate");
  assert.equal(app.state().account.id, 2);
  assert.equal(app.stats().storedAuthId, "auth-2");
  assert.equal(app.stats().signOuts, 1);
});
