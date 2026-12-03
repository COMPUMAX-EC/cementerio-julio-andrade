// Site check run in CI: every local file the page loads exists, and no demo/prototype banner is left.
import { readFileSync, existsSync } from "node:fs";

const html = readFileSync("index.html", "utf8");
const refs = [...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map((m) => m[1]);
let fallos = 0;
for (const r of refs) {
  if (!existsSync(r)) { console.error(`missing file: ${r}`); fallos++; }
}
if (/prototipo/i.test(html)) { console.error("leftover 'prototipo' banner in index.html"); fallos++; }
const cfg = readFileSync("config.js", "utf8");
if (/service_role|sb_secret_/i.test(cfg)) { console.error("config.js must only hold the publishable key"); fallos++; }
console.log(`checked ${refs.length} local references`);
process.exit(fallos ? 1 : 0);
