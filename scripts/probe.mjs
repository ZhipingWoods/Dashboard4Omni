#!/usr/bin/env node
/** Debug helper: evaluate an expression in the rendered page and print the result.
 *   node scripts/probe.mjs http://localhost:4173/ "document.title" [scrollY]
 */
import { spawn } from "node:child_process";
const [url = "http://localhost:4173/", exprOrFile = "document.title", scrollY = "0"] = process.argv.slice(2);
import { readFileSync } from "node:fs";
const expr = exprOrFile.startsWith("@") ? readFileSync(exprOrFile.slice(1), "utf8") : exprOrFile;
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PORT = 9334;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const child = spawn(CHROME, ["--headless=new","--disable-gpu","--no-sandbox","--no-first-run","--disable-crash-reporter","--disable-breakpad","--disable-background-networking","--hide-scrollbars","--user-data-dir=" + process.cwd() + "/.cache/chrome-probe","--remote-debugging-port=" + PORT,"--window-size=1440,1000","about:blank"], { stdio: ["ignore","ignore","ignore"], detached: true });
child.unref();
async function http(p) { const r = await fetch("http://127.0.0.1:" + PORT + p); if (!r.ok) throw new Error(String(r.status)); return r.json(); }
let target = null;
for (let i = 0; i < 60; i++) { try { target = (await http("/json/list")).find((t) => t.type === "page"); if (target) break; } catch {} await sleep(250); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.addEventListener("open", res, { once: true }); ws.addEventListener("error", rej, { once: true }); });
let seq = 0; const pending = new Map();
ws.addEventListener("message", (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); } });
const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++seq; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
await send("Page.enable");
await send("Runtime.enable");
const errors = [];
ws.addEventListener("message", (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === "Runtime.exceptionThrown") {
    const d = m.params.exceptionDetails;
    errors.push("EXC: " + (d.exception && (d.exception.description || d.exception.value)) + " @" + d.url + ":" + d.lineNumber);
  }
  if (m.method === "Runtime.consoleAPICalled" && (m.params.type === "error" || m.params.type === "warning")) {
    errors.push(m.params.type.toUpperCase() + ": " + m.params.args.map((a) => a.value || a.description || "").join(" "));
  }
});
await send("Page.navigate", { url });
await sleep(2600);
if (Number(scrollY)) { await send("Runtime.evaluate", { expression: "window.scrollTo(0," + Number(scrollY) + ")" }); await sleep(300); }
const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
if (errors.length) console.log("PAGE ERRORS:\n" + errors.slice(0, 6).join("\n"));
if (r.exceptionDetails) console.log("EXCEPTION", JSON.stringify(r.exceptionDetails).slice(0, 400));
else console.log(typeof r.result.value === "string" ? r.result.value : JSON.stringify(r.result, null, 2));
try { process.kill(-child.pid, "SIGKILL"); } catch {}
process.exit(0);
