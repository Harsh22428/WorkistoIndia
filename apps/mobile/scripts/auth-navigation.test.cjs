const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");
const { z } = require("zod");

function findElement(node, predicate) {
  if (Array.isArray(node)) return node.map((child) => findElement(child, predicate)).find(Boolean);
  if (!node || typeof node !== "object") return undefined;
  return predicate(node) ? node : findElement(node.props?.children, predicate);
}

function loadSource(file, mocks) {
  const filename = resolve(__dirname, "..", file);
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    fileName: filename,
  });
  const exports = {};
  vm.runInNewContext(outputText, {
    exports,
    require(name) {
      if (name === "zod") return { z };
      if (Object.hasOwn(mocks, name)) return mocks[name];
      throw new Error(`Unexpected import: ${name}`);
    },
  }, { filename });
  return exports;
}

const { parseJobId } = loadSource("src/jobs.ts", {
  "@workisto/shared": { ScreeningQuestionSchema: z.object({}) },
  "./api": {},
});

function successAction(params, history) {
  let stateIndex = 0;
  let destination;
  const jsx = (type, props) => ({ type, props });
  const router = {
    dismissTo(target) {
      destination = target;
      const index = history.lastIndexOf(target.pathname);
      if (index >= 0) history.splice(index + 1);
      else history.splice(history.length - 1, 1, target.pathname);
    },
    canGoBack: () => history.length > 1,
    back() { history.pop(); },
    replace(target) { destination = target; history.splice(history.length - 1, 1, target.pathname); },
  };
  const { default: AccountAccess } = loadSource("app/account-access.tsx", {
    "@workisto/shared": {},
    "expo-web-browser": {},
    "expo-router": { useLocalSearchParams: () => params, useRouter: () => router },
    react: { useState: (initial) => [stateIndex++ === 3 ? true : initial, () => {}], useRef: (initial) => ({ current: initial }), useEffect() {} },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { StyleSheet: { create: (styles) => styles } },
    "../src/access-copy": { useAccessCopy: () => ({ language: "en", copy: { signIn: "Sign in" }, access: {} }) },
    "../src/account-ui": { AccountPage: "AccountPage" },
    "../src/auth-ui": { AuthIntro: "AuthIntro", AuthForm: "AuthForm", AuthSteps: "AuthSteps", PasswordField: "PasswordField" },
    "../src/access-flow": {},
    "../src/api": {},
    "../src/candidate-data": {},
    "../src/jobs": { parseJobId },
    "../src/ui": { Notice: "Notice", Action: "Action", color: {} },
  });
  const action = findElement(AccountAccess(), (node) => node.type === "Action" && node.props.label === "Sign in");
  assert.equal(action.props.label, "Sign in");
  action.props.onPress();
  return { destination, history };
}

test("registration returns to the existing sign-in screen without duplicating it", () => {
  const { history, destination } = successAction({ job: "42" }, ["/", "/sign-in", "/account-access"]);
  assert.deepEqual(history, ["/", "/sign-in"]);
  assert.equal(destination.pathname, "/sign-in");
  assert.equal(destination.params.job, "42");
});

test("direct referral and reset completion open sign-in instead of an unrelated previous screen", () => {
  for (const mode of ["create", "reset"]) {
    const { history, destination } = successAction({ mode }, ["/", "/account-access"]);
    assert.deepEqual(history, ["/", "/sign-in"]);
    assert.equal(destination.pathname, "/sign-in");
  }
});

test("untrusted job context is omitted from the sign-in destination", () => {
  for (const job of ["invalid", "0", ["42", "43"], "9007199254740992"]) {
    const { destination } = successAction({ job }, ["/account-access"]);
    assert.equal(destination.pathname, "/sign-in");
    assert.equal(Object.keys(destination.params).length, 0);
  }
});

async function signInAction(params, history) {
  let stateIndex = 0;
  let destination;
  const jsx = (type, props) => ({ type, props });
  const router = {
    canGoBack: () => history.length > 1,
    back() { history.pop(); },
    dismissTo(target) { destination = target; },
    replace(target) { destination = target; history.splice(history.length - 1, 1, target); },
  };
  const { default: SignIn } = loadSource("app/sign-in.tsx", {
    "@workisto/shared": { LoginIdentifierSchema: z.object({ identifier: z.string().email(), password: z.string().min(1) }) },
    "expo-router": { useLocalSearchParams: () => params, useRouter: () => router },
    react: {
      useState(initial) {
        const index = stateIndex++;
        return [index === 0 ? "candidate@example.com" : index === 1 ? "password" : initial, () => {}];
      },
      useRef: (initial) => ({ current: initial }),
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { StyleSheet: { create: (styles) => styles } },
    "../src/account-ui": { AccountPage: "AccountPage" },
    "../src/auth-ui": { AuthIntro: "AuthIntro", AuthForm: "AuthForm", PasswordField: "PasswordField" },
    "../src/access-copy": { useAccessCopy: () => ({ language: "en", copy: { signIn: "Sign in" }, access: {} }) },
    "../src/jobs": { parseJobId },
    "../src/session": { useSession: () => ({ signIn: async () => {} }) },
    "../src/ui": { Field: "Field", Icon: "Icon", Action: "Action", color: {} },
  });
  const action = findElement(SignIn(), (node) => node.type === "Action" && node.props.label === "Sign in");
  action.props.onPress();
  await new Promise(setImmediate);
  return { history, destination };
}

test("sign-in returns to the protected tab that launched it", async () => {
  for (const tab of ["/saved", "/applications", "/profile"]) {
    const { history } = await signInAction({}, ["/", tab, "/sign-in"]);
    assert.deepEqual(history, ["/", tab]);
  }
});

test("sign-in preserves a valid intended job and falls back home without navigation history", async () => {
  const job = await signInAction({ job: "42" }, ["/sign-in"]);
  assert.equal(job.destination.pathname, "/jobs/[id]");
  assert.equal(job.destination.params.id, "42");
  const direct = await signInAction({}, ["/sign-in"]);
  assert.deepEqual(direct.history, ["/"]);
});
