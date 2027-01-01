const { readFileSync } = require("node:fs");
const { resolve, dirname } = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const { z } = require("zod");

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

module.exports = shared;
