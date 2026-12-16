import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import assert from "node:assert/strict";
const { posts, committee } = JSON.parse(
  readFileSync("published/feed.json", "utf8"),
);
const visible = posts.filter(
  (p) =>
    Number.isSafeInteger(p.release) && p.release > 0 && p.release <= Date.now(),
);
const exported = visible.map(
  ({ id, kind, title, body, event, venue, release, file }) => {
    assert(Number.isSafeInteger(id));
    if (file) {
      mkdirSync("pages-dist/files", { recursive: true });
      copyFileSync(
        "published/files/" + id + ".bin",
        "pages-dist/files/" + id + ".bin",
      );
    }
    return { id, kind, title, body, event, venue, release, file };
  },
);
writeFileSync(
  "pages-dist/feed.json",
  JSON.stringify({ posts: exported, committee }),
);
writeFileSync("pages-dist/.nojekyll", "");
const html = readFileSync("pages-dist/index.html", "utf8");
assert(!html.includes("/admin") && !html.includes("Committee Login"));
assert(html.includes('href="#committee"'));
