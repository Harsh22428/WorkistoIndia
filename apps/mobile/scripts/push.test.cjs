const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");

function loadSource(file, mocks) {
  const filename = resolve(__dirname, "..", file);
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
    fileName: filename,
  });
  const exports = {};
  vm.runInNewContext(outputText, {
    exports,
    require(name) {
      if (Object.hasOwn(mocks, name)) return mocks[name]();
      if (name === "zod") return require("zod");
      throw new Error(`Unexpected import: ${name}`);
    },
  }, { filename });
  return exports;
}

function fixture({ expoGo, configured, executionEnvironment, candidate = true }) {
  let notificationLoads = 0;
  let subscriptions = 0;
  let removed = 0;
  const cleanups = [];
  const subscribe = () => {
    subscriptions++;
    return { remove() { removed++; } };
  };
  const mocks = {
    expo: () => ({ isRunningInExpoGo: () => expoGo }),
    "expo-constants": () => ({
      __esModule: true,
      default: { executionEnvironment, expoConfig: { extra: { candidatePush: configured } } },
      ExecutionEnvironment: { StoreClient: "storeClient" },
    }),
    "expo-crypto": () => ({}),
    "expo-secure-store": () => ({ getItemAsync: async () => null }),
    "expo-notifications": () => {
      notificationLoads++;
      assert.equal(expoGo, false, "Expo Go must never initialize remote notifications");
      return {
        addPushTokenListener: subscribe,
        addNotificationReceivedListener: subscribe,
        addNotificationResponseReceivedListener: subscribe,
        getLastNotificationResponse: () => null,
      };
    },
    "./api": () => ({ requestApi: () => assert.fail("Unexpected backend request") }),
    "./candidate-data": () => ({}),
  };
  const push = loadSource("src/push.ts", mocks);
  Object.assign(mocks, {
    "./push": () => push,
    "@tanstack/react-query": () => ({ useQueryClient: () => ({}) }),
    "expo-router": () => ({ useRouter: () => ({}) }),
    react: () => ({
      useEffect(effect) { const cleanup = effect(); if (cleanup) cleanups.push(cleanup); },
      useState: () => [undefined, () => {}],
    }),
    "react/jsx-runtime": () => ({}),
    "react-native": () => ({ AppState: { addEventListener: () => ({ remove() {} }) } }),
    "./locale": () => ({ useLocale: () => ({ language: "en" }) }),
    "./session": () => ({ useSession: () => ({
      state: candidate ? { status: "candidate", account: { id: 1 } } : { status: "guest" },
      candidateRequest: () => assert.fail("Unexpected authenticated request"),
    }) }),
    "./ui": () => ({}),
  });
  return {
    push,
    ui: loadSource("src/push-ui.tsx", mocks),
    stats: () => ({ notificationLoads, subscriptions, removed }),
    cleanup: () => cleanups.forEach((cleanup) => cleanup()),
  };
}

test("Expo Go skips push loading and listeners regardless of the legacy environment value", async () => {
  for (const executionEnvironment of [undefined, "bare", "storeClient"]) {
    for (const candidate of [false, true]) {
      const app = fixture({ expoGo: true, configured: true, executionEnvironment, candidate });
      assert.equal(app.push.pushAvailable, false);
      assert.equal(app.ui.PushController(), null);
      assert.equal(app.ui.PushPreferences({ accountId: 1 }), null);
      await app.push.stopPush();
      assert.equal(await app.push.synchronizePush(1, () => assert.fail("Unexpected request"), true), false);
      assert.equal(app.stats().notificationLoads, 0);
      assert.equal(app.stats().subscriptions, 0);
    }
  }
});

test("native apps without Firebase skip push loading", async () => {
  const app = fixture({ expoGo: false, configured: false, executionEnvironment: "bare" });
  assert.equal(app.push.pushAvailable, false);
  assert.equal(app.ui.PushController(), null);
  await app.push.stopPush();
  assert.equal(app.stats().notificationLoads, 0);
});

test("configured development builds retain push listeners even with StoreClient environment", async () => {
  const app = fixture({ expoGo: false, configured: true, executionEnvironment: "storeClient" });
  assert.equal(app.push.pushAvailable, true);
  assert.equal(app.stats().notificationLoads, 0);
  assert.equal(app.ui.PushController(), null);
  await app.push.stopPush();
  assert.equal(app.stats().subscriptions, 3);
  app.cleanup();
  assert.equal(app.stats().removed, 3);
});
