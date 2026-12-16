import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
for (const orientation of process.argv.length > 2
  ? process.argv.slice(2)
  : ["wide", "tall"]) {
  const output = "public/replay";
  mkdirSync(output, { recursive: true });
  for (let i = 0; i <= 180; i += 12) {
    const buffers = [];
    for (let j = i; j < Math.min(181, i + 12); j++)
      buffers.push(
        readFileSync("archive/frames/" + orientation + "/" + j + ".webp"),
      );
    writeFileSync(
      output + "/" + orientation + "-" + i / 12 + ".bin",
      Buffer.concat(buffers),
    );
  }
}
