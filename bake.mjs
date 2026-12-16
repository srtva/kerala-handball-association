import { chromium } from "playwright";
import { mkdirSync, readdirSync } from "node:fs";
import sharp from "sharp";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const bundle =
    "/assets/" + readdirSync("dist/assets").find((f) => f.startsWith("court-"));
  for (const [width, height, orientation] of [
    [960, 562, "wide"],
    [448, 910, "tall"],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
    });
    await page.goto("http://127.0.0.1:4173/");
    await page.evaluate(async (bundle) => {
      await document.fonts.ready;
      document.body.replaceChildren();
      const canvas = document.createElement("canvas");
      document.body.append(canvas);
      canvas.style.cssText =
        "width:100vw;height:100vh;position:fixed;top:0;left:0";
      const { createCourt } = await import(bundle);
      const render = createCourt(canvas);
      window.shot = (t) => {
        render(t);
        return canvas.toDataURL("image/jpeg", 0.95).split(",")[1];
      };
    }, bundle);
    const folder = "archive/frames/" + orientation;
    mkdirSync(folder, { recursive: true });
    for (let i = 0; i <= 180; i++) {
      const shot = await page.evaluate((i) => window.shot(i / 180), i);
      await sharp(Buffer.from(shot, "base64"))
        .webp({ quality: 82 })
        .toFile(folder + "/" + i + ".webp");
      if (i % 30 === 0) console.log(orientation, i);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
