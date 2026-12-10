#!/usr/bin/env node
/**
 * Screenshot helper for local visual QA (not part of the site).
 *   node scripts/shot.mjs http://localhost:4173/ screenshots/home.png [width] [height] [full]
 * Drives headless Chrome through the DevTools protocol so we can wait for the
 * JSON fetch to settle before capturing.
 */
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const [url = "http://localhost:4173/", out = "screenshots/home.png", w = "1440", h = "1000", full = "1", scrollY = "0", scale = "2", preFile = ""] = process.argv.slice(2);
import { readFileSync } from "node:fs";
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PORT = 9333;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const child = spawn(
  CHROME,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-crash-reporter",
    "--disable-breakpad",
    "--disable-extensions",
    "--disable-background-networking",
    "--disable-component-update",
    "--disable-sync",
    "--metrics-recording-only",
    "--mute-audio",
    "--hide-scrollbars",
    "--user-data-dir=" + process.cwd() + "/.cache/chrome-prof-" + process.pid + "-" + Date.now(),
    "--remote-debugging-port=" + PORT,
    "--window-size=" + w + "," + h,
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", "ignore"], detached: true }
);
child.unref();

async function http(path) {
  const res = await fetch("http://127.0.0.1:" + PORT + path);
  if (!res.ok) throw new Error("devtools " + path + " " + res.status);
  return res.json();
}

let target = null;
for (let i = 0; i < 60; i++) {
  try {
    const list = await http("/json/list");
    target = list.find((t) => t.type === "page");
    if (target) break;
  } catch {
    /* not up yet */
  }
  await sleep(250);
}
if (!target) throw new Error("devtools page target never appeared");

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener("open", resolve, { once: true });
  ws.addEventListener("error", reject, { once: true });
});

let seq = 0;
const pending = new Map();
const events = new Map();
ws.addEventListener("message", (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
  } else if (msg.method) {
    const waiters = events.get(msg.method);
    if (waiters) {
      events.delete(msg.method);
      waiters.forEach((fn) => fn(msg.params));
    }
  }
});
function send(method, params = {}) {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
function once(method) {
  return new Promise((resolve) => {
    const list = events.get(method) || [];
    list.push(resolve);
    events.set(method, list);
  });
}

await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: Number(w), height: Number(h), deviceScaleFactor: Number(scale), mobile: false });

const loaded = once("Page.loadEventFired");
await send("Page.navigate", { url });
await Promise.race([loaded, sleep(8000)]);
await sleep(1800); /* let fetch + render settle */
if (preFile) {
  const pre = readFileSync(preFile.startsWith("@") ? preFile.slice(1) : preFile, "utf8");
  await send("Runtime.evaluate", { expression: pre, awaitPromise: true });
  await sleep(600);
}
if (Number(scrollY) > 0) {
  await send("Runtime.evaluate", { expression: "window.scrollTo(0, " + Number(scrollY) + ")", awaitPromise: true });
  await sleep(400);
}

const metrics = await send("Page.getLayoutMetrics");
const cssWidth = Math.ceil(metrics.cssContentSize.width);
let height = Math.ceil(metrics.cssContentSize.height);
if (full === "1") height = Math.min(height, 12000);

const shot = await send("Page.captureScreenshot", {
  format: "png",
  captureBeyondViewport: full === "1",
  clip: full === "1" ? { x: 0, y: 0, width: cssWidth, height, scale: 1 } : undefined,
});

await mkdir(dirname(out), { recursive: true });
await writeFile(out, Buffer.from(shot.data, "base64"));
console.log("saved " + out + " (" + cssWidth + "x" + height + ")");

ws.close();
try { process.kill(-child.pid, "SIGKILL"); } catch { try { child.kill("SIGKILL"); } catch {} }
process.exit(0);
