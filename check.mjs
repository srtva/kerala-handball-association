import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { local } from "./shared.js";
const data = mkdtempSync(join(tmpdir(), "kha-test-"));
let service, base, browser;
const password = randomBytes(20).toString("hex");
async function boot() {
  service = spawn(process.execPath, ["server.mjs"], {
    env: {
      ...process.env,
      DATA_DIR: data,
      PORT: "0",
      HOST: "127.0.0.1",
      PUBLIC_ORIGIN: "",
      NODE_ENV: "test",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const [log] = await once(service.stdout, "data");
  base = "http://127.0.0.1:" + String(log).trim().split(" ").pop();
}
async function stop() {
  if (service?.exitCode === null && !service.killed) {
    service.kill();
    await once(service, "exit");
  }
}
try {
  await boot();
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  const admin = await browser.newPage({ reducedMotion: "reduce" });
  admin.setDefaultTimeout(4500);
  admin.on("pageerror", console.error);
  await admin.goto(base + "/admin");
  await admin.fill(
    "[name=code]",
    readFileSync(join(data, "setup-code.txt"), "utf8"),
  );
  await admin.fill("[name=name]", "owner");
  await admin.fill("[name=password]", password);
  await admin.click("form button.btn");
  await admin.click('summary:text("Editor access")');
  await admin.fill("#invite [name=name]", "editor");
  await admin.fill("#invite [name=password]", password);
  await admin.click("#invite button");
  await admin.waitForSelector("#accounts button");
  const headers = { "X-KHA": "1", Origin: base };
  const secondary = await browser.newPage();
  const req = secondary.request;
  assert.equal(
    (
      await req.post(base + "/api/login", {
        headers,
        data: { name: "editor", password },
      })
    ).status(),
    200,
  );
  assert.equal((await req.get(base + "/api/users")).status(), 403);
  assert.equal((await fetch(base + "/api/posts")).status, 401);
  console.log("Setup, login and role separation passed");
  await admin.click(".new");
  await admin.selectOption("[name=kind]", "Event");
  const title = "District trials <b>2028</b>";
  await admin.fill("[name=title]", title);
  await admin.fill("[name=event]", "2028-04-12T10:00");
  const pdf = await secondary.pdf();
  await admin.setInputFiles("input[type=file]", {
    name: "rules.pdf",
    mimeType: "application/pdf",
    buffer: pdf,
  });
  async function save() {
    await admin.click("#edit .btn");
    await admin.waitForSelector("#edit", { state: "hidden" });
  }
  await save();
  const feed = async () => await (await fetch(base + "/api/feed")).json();
  const hidden = async () =>
    assert(!(await feed()).posts.some((p) => p.title === title));
  await hidden();
  const [draft] = await (await req.get(base + "/api/posts")).json();
  const download = () => fetch(base + "/api/files/" + draft.id);
  assert.equal((await download()).status, 404);
  const edit = () => admin.click(".list .entry:first-child");
  await edit();
  await admin.selectOption("[name=status]", "schedule");
  await admin.fill("[name=when]", local(Date.now() + 86400000));
  await save();
  await hidden();
  assert.equal((await download()).status, 404);
  await edit();
  await admin.fill("[name=event]", "2028-04-15T11:00");
  await admin.selectOption("[name=status]", "publish");
  await save();
  const p = (await feed()).posts.find((p) => p.title === title);
  assert.equal(p.event, "2028-04-15T11:00");
  assert.deepEqual(Buffer.from(await (await download()).arrayBuffer()), pdf);
  console.log(
    "Draft privacy, scheduled release privacy, rescheduling and downloads passed",
  );
  const visitor = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  visitor.setDefaultTimeout(4000);
  await visitor.goto(base);
  await visitor.click("#toggle");
  await visitor.click('nav a[href="#events"]');
  await visitor.click(".entry");
  assert.equal(await visitor.textContent("#detailTitle"), title);
  await visitor.keyboard.press("Escape");
  await visitor.click("button[data-filter=documents]");
  assert.equal(await visitor.locator(".entry").count(), 1);
  await visitor.click(".slides button:last-child");
  assert.equal(await visitor.textContent(".index"), "02");
  await visitor.click(".teams button");
  await visitor.click(".content a");
  await visitor.selectOption("#district", "Palakkad");
  assert.match(await visitor.getAttribute("#enquire", "href"), /Palakkad/);
  console.log(
    "Public mobile navigation, calendar, documents, photos and district enquiry passed",
  );
  admin.on("dialog", (d) => d.accept());
  await admin.click("#accounts button");
  await admin.waitForSelector("#accounts button", { state: "hidden" });
  assert.equal((await req.get(base + "/api/posts")).status(), 401);
  await stop();
  await boot();
  assert((await feed()).posts.some((p) => p.title === title));
  assert.deepEqual(Buffer.from(await (await download()).arrayBuffer()), pdf);
  console.log("Editor revocation and restart persistence passed");
} finally {
  await browser?.close();
  await stop();
  rmSync(data, { recursive: true, force: true });
}
