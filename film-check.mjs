import { chromium } from "playwright";
import sharp from "sharp";
const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const [width, height] of [
    [1366, 800],
    [390, 844],
  ]) {
    const p = await b.newPage({ viewport: { width, height } });
    p.on("pageerror", console.error);
    p.on("console", (e) => {
      if (["error", "warning"].includes(e.type()))
        console.log(e.text().slice(0, 160));
    });
    await p.goto("http://127.0.0.1:4173/");
    await p.waitForSelector(".reel.ready", { timeout: 8000 });
    await p.waitForTimeout(1450);
    for (const t of width === 390
      ? [0.34, 0.56, 0.81, 0.97]
      : [0.34, 0.48, 0.76, 0.81, 0.85, 0.91, 0.98]) {
      await p.evaluate(
        (t) =>
          window.scrollTo({
            top: t
              ? (document.querySelector(".reel").offsetHeight - innerHeight) *
                (0.055 + t * 0.915)
              : 0,
            behavior: "instant",
          }),
        t,
      );
      await p.waitForTimeout(180);
      await sharp(await p.screenshot())
        .resize(t ? Math.min(width, 570) : Math.min(width, 920))
        .png()
        .toFile("/tmp/k" + width + "-" + t + ".png");
    }
    await p.close();
  }
} finally {
  await b.close();
}
