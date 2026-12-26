import { execFileSync } from "node:child_process";

// Invoke each pinned compiler directly. Several packages supply a binary named tsc.
for (const pkg of ["ts57", "typescript", "ts60", "ts71"]) {
  const run = (...args) => execFileSync(process.execPath, ["node_modules/" + pkg + "/bin/tsc", ...args], { stdio: "inherit" });
  run("--version");
  run("-p", "tsconfig.contract.json", "--lib", "ES2022,DOM,DOM.Iterable");
  run("-p", "tsconfig.contract.json", "--lib", "ES2022,WebWorker");
  run("-p", "tsconfig.node.json");
  console.log("[OK] strict types in browser, worker and Node.js");
}
