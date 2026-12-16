import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--disable-webgl"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1240, height: 800 },
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("http://127.0.0.1:4173");
  await page.waitForSelector(".reel.ready");
  await page.click(".play");
  await page.waitForFunction(
    () =>
      document.querySelector(".filmBottom strong").textContent === "The pass" &&
      scrollY > 250,
  );
  await page.click(".resume");
  await page.locator(".playhead").evaluate((el) => {
    el.value = 810;
    el.dispatchEvent(new Event("input"));
  });
  await page.waitForFunction(
    () =>
      document.querySelector(".filmBottom strong").textContent ===
      "Off the post",
  );
  const paused = await page.evaluate(() => scrollY);
  assert.equal(await page.textContent(".resume"), "Play");
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => scrollY), paused);
  await page.click(".resume");
  await page.waitForFunction(
    () => document.querySelector(".resume").textContent === "Replay",
  );
  assert.equal(await page.textContent(".filmBottom strong"), "Goal");
  await page.click(".resume");
  await page.waitForFunction(() => scrollY < 500);
  await page.waitForTimeout(1300);
  await page.click(".filmTop a");
  await page.waitForFunction(
    () =>
      Math.abs(document.querySelector("#notices").getBoundingClientRect().top) <
      2,
  );
  assert.deepEqual(errors, []);
  console.log("No-WebGL playback, pause, resume, replay and skip passed");
} finally {
  await browser.close();
}
