import { chromium } from "playwright";
import sharp from "sharp";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
await Promise.all(
  [
    [1440, 900],
    [390, 844],
    [1024, 768],
    [320, 690],
    [768, 1024],
    [1366, 768],
  ].map(async ([width, height]) => {
    const p = await browser.newPage({ viewport: { width, height } });
    p.on("pageerror", console.error);
    await p.goto("http://127.0.0.1:4173");
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(1600);
    console.log(width, await p.evaluate(() => document.body.scrollWidth));
    await sharp(await p.screenshot())
      .resize(Math.min(width, 900))
      .png()
      .toFile("/tmp/site" + width + ".png");
    await p.close();
  }),
);
await browser.close();
