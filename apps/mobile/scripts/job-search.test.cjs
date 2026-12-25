const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");

function nodes(tree) {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!tree || typeof tree !== "object") return [];
  return [tree, ...nodes(tree.props?.children), ...nodes(tree.props?.ListHeaderComponent)];
}
function fixture({ locationGranted = false } = {}) {
  const states = [], navigation = [];
  let index = 0, tree, applied, refreshes = 0;
  const jsx = (type, props) => ({ type, props });
  const text = {
    role: "Job title", rolePlaceholder: "Search work", city: "City or area", cityPlaceholder: "City",
    search: "Search jobs", clear: "Clear filters", jobType: "Job type", all: "All", full_time: "Full-time",
    results: (count) => `${count} jobs found`, verified: "Verified employer",
  };
  const mocks = {
    react: { useState(initial) { const key = index++; if (!(key in states)) states[key] = initial; return [states[key], (value) => { states[key] = typeof value === "function" ? value(states[key]) : value; }]; } },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { FlatList: "FlatList", Text: "Text", TextInput: "TextInput", View: "View", Pressable: "Pressable", Keyboard: { dismiss() {} }, StyleSheet: { create: (value) => value, hairlineWidth: 1 } },
    "expo-router": { useRouter: () => ({ push: (target) => navigation.push(target) }) },
    "expo-location": { Accuracy: { Low: 1 }, requestForegroundPermissionsAsync: async () => ({ granted: locationGranted }), getCurrentPositionAsync: async () => ({ coords: { latitude: 26.9124, longitude: 75.7873 } }) },
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ bottom: 0 }) },
    "@workisto/shared": { JOB_TYPES: ["full_time", "part_time"], JOINING_URGENCIES: ["immediate"], joiningLabels: { immediate: { en: "Immediate", hi: "तुरंत" } } },
    "@tanstack/react-query": {
      useQuery: () => ({ data: { sectors: [], categories: [] }, isPending: false }),
      useInfiniteQuery: ({ queryKey }) => { applied = queryKey[1]; return { data: { pages: [{ jobs: [], total: 0 }] }, refetch: () => { refreshes++; } }; },
    },
    "../../src/job-display": { jobTypeLabel: (type) => text[type], salary: () => "Salary" },
    "../../src/jobs": {},
    "../../src/job-card-actions": { JobCardActions: "JobCardActions" },
    "../../src/locale": { useLocale: () => ({ text, locale: "en-IN", language: "en" }) },
    "../../src/ui": { Action: "Action", Field: "Field", Icon: "Icon", LoadingRows: "LoadingRows", Notice: "Notice", color: {}, space: {}, radius: {}, typography: {} },
  };
  const filename = resolve(__dirname, "../app/(main)/index.tsx");
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX }, fileName: filename });
  const exports = {};
  vm.runInNewContext(outputText, { exports, Intl, setTimeout, clearTimeout, require(name) { assert.ok(Object.hasOwn(mocks, name), `Unexpected import ${name}`); return mocks[name]; } }, { filename });
  function render() { index = 0; tree = exports.default(); return nodes(tree); }
  function find(predicate) { const node = render().find(predicate); assert.ok(node, "Control exists"); return node; }
  function hasText(node, value) { return nodes(node).some((child) => {
    const children = child.props?.children;
    return children === value || Array.isArray(children) && children.filter((item) => typeof item === "string").join("") === value;
  }); }
  return {
    text, navigation, render,
    get filters() { render(); return applied; },
    get refreshes() { return refreshes; },
    openFilters() { find((node) => node.type === "Pressable" && node.props.accessibilityState?.expanded !== undefined).props.onPress(); render(); },
    edit(label, value) { find((node) => ["Field", "TextInput"].includes(node.type) && (node.props.label ?? node.props.accessibilityLabel) === label).props.onChangeText(value); render(); },
    search() { find((node) => node.props?.accessibilityLabel === text.search).props.onPress(); render(); },
    select(label) { find((node) => node.type === "Pressable" && hasText(node, label)).props.onPress(); render(); },
    sort(label) { find((node) => node.props.title === label).props.onPress(); render(); },
    hasCity() { return render().some((node) => node.type === "Field" && node.props.label === text.city); },
    async nearby() { find((node) => node.type === "Pressable" && hasText(node, "Near me")).props.onPress(); await new Promise(setImmediate); render(); },
    messages() { return render().filter((node) => node.props?.accessibilityLiveRegion === "polite").map((node) => node.props.children); },
    job(item) { render(); return nodes(tree.props.renderItem({ item })); },
  };
}

test("compact search applies a trimmed role and repeats the same search as a refresh", () => {
  const app = fixture();
  assert.equal(app.hasCity(), false);
  app.edit(app.text.role, "  Delivery  ");
  assert.equal(app.filters.role, "");
  app.search(); assert.equal(app.filters.role, "Delivery");
  app.search(); assert.equal(app.refreshes, 1);
});

test("location and job type apply together, close filters, and can be cleared", () => {
  const app = fixture(); app.openFilters();
  app.edit(app.text.city, " Jaipur "); app.select("Full-time"); app.search();
  assert.equal(app.filters.city, "Jaipur"); assert.equal(app.filters.type, "full_time");
  assert.equal(app.hasCity(), false);
  app.select(app.text.clear);
  assert.equal(app.filters.role, ""); assert.equal(app.filters.city, ""); assert.equal(app.filters.type, undefined);
});

test("invalid numeric filters stay open with a recoverable error and preserve applied search", () => {
  const app = fixture(); app.openFilters();
  app.edit("Your experience (years)", "61"); app.search();
  assert.equal(app.filters.experience, undefined); assert.equal(app.hasCity(), true);
  assert.ok(app.messages().some((message) => message.includes("0 and 60")));
  app.edit("Your experience (years)", "2"); app.search();
  assert.equal(app.filters.experience, "2"); assert.equal(app.hasCity(), false);
});

test("denied location leaves city search available; granted location can be toggled off", async () => {
  const denied = fixture(); await denied.nearby();
  assert.equal(denied.filters.near, undefined);
  assert.ok(denied.messages().some((message) => message.includes("search by city")));
  denied.openFilters(); assert.equal(denied.hasCity(), true);
  const granted = fixture({ locationGranted: true }); await granted.nearby();
  assert.equal(granted.filters.near.lat, 26.91); assert.equal(granted.filters.near.lng, 75.79);
  await granted.nearby(); assert.equal(granted.filters.near, undefined);
});

test("a job row only labels verified employers and opens the correct job", () => {
  const app = fixture();
  const base = { id: 42, job_title: "Delivery", employers: { company_name: "Company", verification_status: "pending" } };
  const unverified = app.job(base);
  assert.equal(unverified.some((node) => node.props?.children === app.text.verified), false);
  assert.ok(unverified.some((node) => node.props.children === "No fees"));
  assert.ok(unverified.some((node) => node.type === "JobCardActions" && node.props.job.id === 42));
  unverified.find((node) => node.props.accessibilityRole === "link").props.onPress(); assert.equal(app.navigation[0].params.id, "42");
  const verified = app.job({ ...base, employers: { ...base.employers, verification_status: "verified" } });
  assert.equal(verified.some((node) => node.props?.children === app.text.verified), true);
});

test("salary and newest sorts replace distance and preserve the search", async () => {
  const app = fixture({ locationGranted: true });
  app.edit(app.text.role, "Driver"); await app.nearby();
  app.openFilters(); app.sort("Highest salary"); app.search();
  assert.equal(app.filters.sort, "salary_desc"); assert.equal(app.filters.near, undefined);
  assert.equal(app.filters.role, "Driver");
  app.openFilters(); app.sort("Newest first"); app.search();
  assert.equal(app.filters.sort, undefined);
});

test("salary range preserves invalid input and applies after correction", () => {
  const app = fixture();
  app.openFilters();
  app.edit("Minimum salary (₹)", "20000"); app.edit("Maximum salary (₹)", "15000"); app.search();
  assert.equal(app.filters.salary, undefined);
  assert.ok(app.messages().some((message) => message.includes("Maximum salary")));
  app.edit("Maximum salary (₹)", "25000"); app.search();
  assert.equal(app.filters.salary, "20000");
  assert.equal(app.filters.salaryMax, "25000");
});

test("joining urgency combines with role and resets with other filters", () => {
  const app = fixture();
  app.edit(app.text.role, "Driver"); app.openFilters(); app.sort("Immediate"); app.search();
  assert.equal(app.filters.urgency, "immediate"); assert.equal(app.filters.role, "Driver");
  app.select(app.text.clear); assert.equal(app.filters.urgency, undefined);
});
