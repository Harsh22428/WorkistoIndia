const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");

function chatFixture(ids = [9]) {
  const refs = [];
  const effectDeps = [];
  const mutations = [];
  const requests = [];
  let refIndex = 0;
  let effectIndex = 0;
  let mutationIndex = 0;
  let effects = [];
  const thread = {
    data: { pages: [{ can_send: false, blocked_by_me: false, messages: [] }] },
    refetch: async () => {},
  };
  function setMessages(ids) {
    thread.data.pages[0].messages = ids.map((id) => ({
      id, mine: false, read_at: null, body: `Message ${id}`, created_at: "2026-11-29T10:00:00Z",
    }));
  }
  setMessages(ids);
  const jsx = (type, props) => ({ type, props });
  const mocks = {
    "@tanstack/react-query": {
      useInfiniteQuery: () => thread,
      useMutation(options) {
        const index = mutationIndex++;
        if (!mutations[index]) {
          mutations[index] = {
            error: null,
            isPending: false,
            mutate(value) { this.isPending = true; this.error = null; requests.push({ index, value }); },
          };
          // React Query exposes a stable, callable mutate function.
          mutations[index].mutate = mutations[index].mutate.bind(mutations[index]);
        }
        mutations[index].options = options;
        return mutations[index];
      },
    },
    "@workisto/shared": {},
    "expo-crypto": {},
    "expo-router": {},
    react: {
      useRef(initial) { const index = refIndex++; return refs[index] ??= { current: initial }; },
      useState(initial) { return [initial, () => {}]; },
      useEffect(effect, deps) {
        const index = effectIndex++;
        if (!effectDeps[index] || deps.some((value, position) => value !== effectDeps[index][position])) effects.push(effect);
        effectDeps[index] = deps;
      },
    },
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "Fragment" },
    "react-native": { Alert: {}, Text: "Text", StyleSheet: { create: (styles) => styles } },
    "../src/account-ui": {},
    "../src/candidate-data": {},
    "../src/jobs": {},
    "../src/profile-copy": { useProfileCopy: () => ({
      copy: {}, language: "en", locale: "en-IN", problem: (error) => error.message, text: { retry: "Try again" },
    }) },
    "../src/session": { useSession: () => ({ candidateRequest: () => assert.fail("Unexpected request during render") }) },
    "../src/ui": { Action: "Action", Notice: "Notice", Field: "Field", color: {} },
  };
  const filename = resolve(__dirname, "../app/application-chat.tsx");
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    fileName: filename,
  });
  const exports = {};
  vm.runInNewContext(`${outputText}\nexports.Chat = Chat;`, {
    exports,
    Intl,
    require(name) {
      if (name === "zod") return require("zod");
      if (Object.hasOwn(mocks, name)) return mocks[name];
      throw new Error(`Unexpected import: ${name}`);
    },
  }, { filename });
  return {
    requests,
    setMessages,
    render() {
      refIndex = effectIndex = mutationIndex = 0;
      effects = [];
      const tree = exports.Chat({ accountId: 1, id: 2 });
      effects.forEach((effect) => effect());
      return tree;
    },
    fail() { mutations[0].isPending = false; mutations[0].error = new Error("network"); },
    succeed(through) { mutations[0].isPending = false; mutations[0].error = null; mutations[0].options.onSuccess({ ok: true }, through); },
  };
}

function nodes(tree) {
  if (!tree) return [];
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (typeof tree !== "object") return [tree];
  return [tree, ...nodes(tree.props?.children)];
}

test("a failed read receipt remains visible and can be retried for the same messages", () => {
  const chat = chatFixture();
  chat.render();
  assert.deepEqual(chat.requests, [{ index: 0, value: 9 }]);
  chat.fail();
  const failed = nodes(chat.render());
  assert(failed.some((node) => typeof node === "string" && node.includes("Could not mark messages as read.")));
  const retry = failed.find((node) => node.type === "Action" && node.props.label === "Try again");
  assert(retry, "Failed receipts need a visible retry action");
  retry.props.onPress();
  assert.deepEqual(chat.requests, [{ index: 0, value: 9 }, { index: 0, value: 9 }]);
  chat.succeed(9);
  assert(!nodes(chat.render()).some((node) => typeof node === "string" && node.includes("Could not mark messages as read.")));
});

test("read acknowledgements use the highest unread id and never move backwards", () => {
  const chat = chatFixture([9, 3]);
  chat.render();
  assert.equal(chat.requests[0].value, 9);
  chat.setMessages([10]);
  chat.render();
  assert.equal(chat.requests[1].value, 10);
  chat.succeed(10);
  chat.succeed(9);
  chat.setMessages([9]);
  chat.render();
  assert.equal(chat.requests.length, 2, "Out-of-order responses must not repeat acknowledged receipts");
});
